"""Accept signed, content-free usage receipts from the Studio server only."""

import hashlib
import hmac
import time
from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from artloupe.config import SecretUnavailable, resolve_secret
from artloupe.metering import NodeMetric, estimate_cost_usd, get_metrics_sink

router = APIRouter()
Count = Annotated[int, Field(strict=True, ge=0, le=10_000_000)]


class Usage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    input_tokens: Count
    output_tokens: Count
    cache_read_tokens: Count


class Receipt(BaseModel):
    model_config = ConfigDict(extra="forbid")
    run_id: UUID
    call_id: UUID
    node: Literal["worksheet-plan", "worksheet-image", "worksheet-svg", "drawing-dice"]
    model: str = Field(pattern=r"^gpt-[a-z0-9.-]{1,80}$")
    started_ms: int
    duration_ms: Count
    status: Literal["ok", "error"]
    usage: Usage | None

    def metric(self) -> NodeMetric:
        counts = self.usage.model_dump() if self.usage else {}
        return NodeMetric(
            run_id=f"practice:{self.run_id}",
            owner="studio",
            node=self.node,
            attempt=1,
            started_at=datetime.fromtimestamp(self.started_ms / 1000, UTC),
            duration_ms=self.duration_ms,
            status=self.status,
            model=self.model,
            cost_usd=estimate_cost_usd(self.model, **counts) if self.usage else None,
            inference=[{"provider": "openai", "call_id": str(self.call_id)}],
            **counts,
        )


@router.post("/internal/practice-usage", status_code=204)
async def record_practice(request: Request) -> Response:
    # Do not let a browser supply ledger entries, even with a valid artist session.
    try:
        secret = resolve_secret("PRACTICE_METERING_KEY")
    except SecretUnavailable:
        secret = None
    if not secret or len(secret) < 32:
        raise HTTPException(503, "Practice metering unavailable")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 2048:
            raise HTTPException(413)
        body.extend(chunk)
    signature = hmac.digest(secret.encode(), body, hashlib.sha256).hex()
    supplied = request.headers.get("x-practice-signature", "")
    if not hmac.compare_digest(signature.encode(), supplied.encode()):
        raise HTTPException(403)
    try:
        receipt = Receipt.model_validate_json(body)
    except ValidationError as exc:
        raise HTTPException(422, "Invalid receipt") from exc
    if abs(time.time() * 1000 - receipt.started_ms - receipt.duration_ms) > 300_000:
        raise HTTPException(400, "Expired receipt")
    try:
        await get_metrics_sink().flush([receipt.metric()])
    except UniqueViolation as exc:
        if exc.diag.constraint_name != "practice_call_once":
            raise
    return Response(status_code=204)
