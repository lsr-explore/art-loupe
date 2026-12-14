"""Structured text through the OpenAI Responses API. Never send image bytes or enable tools."""

import json

import httpx

from artloupe.agent.ai.contracts import Completion, ProviderUnavailable, TextRequest, TokenUsage
from artloupe.config import get_openai_api_key


def strict_schema(request: TextRequest) -> dict:
    schema = request.schema.model_json_schema()
    # Nullable fields still have to be present in a strict response.
    for obj in [schema, *schema.get("$defs", {}).values()]:
        if obj.get("type") == "object":
            obj["required"] = list(obj["properties"])
            for prop in obj["properties"].values():
                prop.pop("default", None)
    return schema


class OpenAITextProvider:
    provider = "openai"

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._key = get_openai_api_key()
        self._transport = transport

    async def generate(self, request: TextRequest) -> Completion:
        settings = request.selection.settings
        model = request.selection.model
        stream = settings.transport == "beta-stream"
        body = {
            "model": model.model,
            "store": False,
            "stream": stream,
            "instructions": request.system,
            "input": request.user,
            "max_output_tokens": settings.max_output_tokens,
            "text": {
                "format": {
                    "type": "json_schema",
                    "name": request.schema.__name__,
                    "strict": True,
                    "schema": strict_schema(request),
                }
            },
        }
        try:
            async with (
                httpx.AsyncClient(
                    transport=self._transport, timeout=settings.timeout_seconds
                ) as client,
                client.stream(
                    "POST",
                    f"{model.endpoint}/v1/responses",
                    headers={"Authorization": f"Bearer {self._key}"},
                    json=body,
                ) as response,
            ):
                response.raise_for_status()
                if not stream:
                    return completion(json.loads(await response.aread()))
                async for line in response.aiter_lines():
                    if line.startswith("data:"):
                        event = json.loads(line[5:])
                        if event["type"] in {"response.completed", "response.incomplete"}:
                            return completion(event["response"])
        except (httpx.HTTPError, KeyError, ValueError, TypeError, AttributeError):
            raise ProviderUnavailable("OpenAI could not return a structured response") from None
        raise ProviderUnavailable("OpenAI stream ended before completion")


def completion(payload: dict) -> Completion:
    usage = payload["usage"]
    cached = usage.get("input_tokens_details", {}).get("cached_tokens", 0)
    parts = [
        part
        for message in payload["output"]
        if message["type"] == "message"
        for part in message["content"]
    ]
    refused = any(part["type"] == "refusal" for part in parts)
    complete = payload["status"] == "completed" and not refused
    return Completion(
        text=next((part["text"] for part in parts if part["type"] == "output_text"), None)
        if complete
        else None,
        model=payload["model"],
        finish_reason="refusal" if refused else "end_turn" if complete else "incomplete",
        usage=TokenUsage(usage["input_tokens"] - cached, usage["output_tokens"], cached),
    )
