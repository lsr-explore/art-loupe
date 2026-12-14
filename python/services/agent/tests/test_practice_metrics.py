import hmac
import json
import time
from decimal import Decimal
from uuid import uuid4

import httpx
import pytest
from fastapi import FastAPI

from artloupe.agent import practice_metrics
from artloupe.metering import InMemoryMetricsSink

pytestmark = pytest.mark.trace(flow="ops.observability", category="functionality")


async def test_only_signed_current_receipts_are_priced(monkeypatch: pytest.MonkeyPatch) -> None:
    app = FastAPI()
    app.include_router(practice_metrics.router)
    sink = InMemoryMetricsSink()
    key = "s" * 32
    monkeypatch.setattr(practice_metrics, "resolve_secret", lambda name: key)
    monkeypatch.setattr(practice_metrics, "get_metrics_sink", lambda: sink)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:

        async def deliver(**changes: object) -> int:
            receipt = dict(
                run_id=str(uuid4()),
                call_id=str(uuid4()),
                node="worksheet-image",
                model="gpt-image-2.5-flare",
                started_ms=int(time.time() * 1000),
                duration_ms=20,
                status="ok",
                usage=dict(input_tokens=150, output_tokens=900, cache_read_tokens=0),
            )
            receipt.update(changes)
            body = json.dumps(receipt).encode()
            signature = hmac.digest(key.encode(), body, "sha256").hex()
            return (
                await client.post(
                    "/internal/practice-usage",
                    content=body,
                    headers={"x-practice-signature": signature},
                )
            ).status_code

        assert (await client.post("/internal/practice-usage", content=b"{}")).status_code == 403
        assert await deliver(started_ms=0) == 400
        assert await deliver(prompt="forbidden") == 422
        assert await deliver() == 204
        assert await deliver(usage=None) == 204
        assert [row.cost_usd for row in sink.metrics] == [Decimal("0.02775"), None]
