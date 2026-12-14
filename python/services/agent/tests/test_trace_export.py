import json
from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

import pytest

from artloupe.agent.trace_export import queue_trace, trace_payload
from artloupe.metering import NodeMetric

pytestmark = pytest.mark.trace(flow="ops.observability", category="privacy")


def test_trace_contains_only_safe_measurements() -> None:
    metric = NodeMetric(
        owner="sensitive-owner",
        run_id="sensitive-run",
        node="plan",
        started_at=datetime.now(UTC),
        duration_ms=112,
        attempt=2,
        status="error",
        model="gpt-5.4",
        error="PlanningFailed: sensitive question",
        input_tokens=10,
        cache_read_tokens=3,
        output_tokens=4,
        cost_usd=Decimal("0.0001"),
        inference=[{"prompt": "sensitive instructions", "output": "sensitive response"}],
    )
    unknown = metric.model_copy(
        update={"node": "sensitive-name", "model": "sensitive-model", "error": "sensitive-error"}
    )
    payload = trace_payload("Project", [metric, unknown], uuid4())
    assert "sensitive" not in json.dumps(payload)
    root, plan, other = payload["post"]
    assert root["error"] == "planning_failed"
    assert plan["parent_run_id"] == root["trace_id"] == other["parent_run_id"]
    assert plan["dotted_order"].startswith(root["dotted_order"] + ".")
    assert all(not row["inputs"] and not row["outputs"] for row in payload["post"])
    metadata = plan["extra"]["metadata"]
    assert metadata["ls_model_name"] == "gpt-5.4"
    assert metadata["attempt"] == 2
    assert metadata["usage_metadata"]["total_tokens"] == 17
    assert metadata["usage_metadata"]["total_cost"] == 0.0001
    assert other["name"] == "step" and other["error"] == "error"


def test_tracing_needs_opt_in_and_is_disabled_in_ci(monkeypatch: pytest.MonkeyPatch) -> None:
    metric = NodeMetric(
        owner="artist",
        run_id=str(uuid4()),
        node="survey",
        started_at=datetime.now(UTC),
        duration_ms=1,
        attempt=1,
        status="ok",
    )
    from artloupe.metering import get_settings

    monkeypatch.setattr(get_settings(), "artloupe_langsmith_enabled", False)
    queue_trace("Project", [metric])
    monkeypatch.setattr(get_settings(), "artloupe_langsmith_enabled", True)
    monkeypatch.setenv("CI", "true")
    queue_trace("Project", [metric])
