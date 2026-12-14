"""Opt-in LangSmith base traces. Build from counters, never from graph state or exceptions."""

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID, uuid4

import httpx
from psycopg import AsyncConnection

from artloupe.config import resolve_secret, running_in_ci
from artloupe.metering import MODEL_PRICES, NodeMetric, get_settings

logger = logging.getLogger(__name__)
Feature = Literal["Project", "Learning"]
NODES = frozenset(
    {
        "load_project",
        "face_gate",
        "survey",
        "direct",
        "analyse",
        "interpret",
        "gather_lessons",
        "plan",
        "critique",
        "learning-retrieval",
        "learning-answer",
    }
)
_PENDING: set[asyncio.Task[None]] = set()


def _order(start: datetime, identifier: UUID) -> str:
    return start.astimezone(UTC).strftime("%Y%m%dT%H%M%S%fZ") + str(identifier)


def _error_category(row: NodeMetric) -> str | None:
    if row.status == "ok":
        return None
    # Prefixes are defined by the node recorder. Never forward an exception message.
    prefix = (row.error or "").partition(":")[0]
    return {
        "CancelledError": "interrupted",
        "WallClockExceeded": "deadline_exceeded",
        "ProjectNotFound": "project_not_found",
        "PhotographUnavailable": "photograph_unavailable",
        "RoutingFailed": "routing_failed",
        "AnalysisFailed": "analysis_failed",
        "PlanningFailed": "planning_failed",
        "CritiqueFailed": "critique_failed",
        "ProviderUnavailable": "provider_unavailable",
        "TimeoutError": "timeout",
    }.get(prefix, row.status)


def trace_payload(feature: Feature, metrics: list[NodeMetric], trace_id: UUID) -> dict:
    """Explicit field allowlist. Unknown provider IDs and node names may contain user text."""
    start = min(row.started_at for row in metrics)
    end = max(row.started_at + timedelta(milliseconds=row.duration_ms) for row in metrics)
    root = str(trace_id)
    common = {"session_name": "Art Loupe", "trace_id": root, "inputs": {}, "outputs": {}}
    order = _order(start, trace_id)
    runs = [
        {
            **common,
            "id": root,
            "name": feature,
            "run_type": "chain",
            "dotted_order": order,
            "start_time": start.isoformat(),
            "end_time": end.isoformat(),
            "error": next((_error_category(row) for row in metrics if row.status != "ok"), None),
            "extra": {"metadata": {"reexecutions": sum(row.attempt > 1 for row in metrics)}},
        }
    ]
    for row in metrics:
        child = uuid4()
        metadata: dict[str, object] = {
            "attempt": row.attempt,
            "status": row.status,
            "input_tokens": row.input_tokens,
            "output_tokens": row.output_tokens,
            "cache_read_tokens": row.cache_read_tokens,
            "cache_write_tokens": row.cache_write_tokens,
            "estimated_usd": format(row.cost_usd, "f") if row.cost_usd is not None else None,
        }
        if row.model:
            metadata["usage_metadata"] = {
                "input_tokens": row.total_tokens - row.output_tokens,
                "output_tokens": row.output_tokens,
                "total_tokens": row.total_tokens,
                "input_token_details": {
                    "cache_read": row.cache_read_tokens,
                    "cache_creation": row.cache_write_tokens,
                },
                **({"total_cost": float(row.cost_usd)} if row.cost_usd is not None else {}),
            }
        if row.model in MODEL_PRICES:
            metadata["ls_model_name"] = row.model
        runs.append(
            {
                **common,
                "id": str(child),
                "parent_run_id": root,
                "name": row.node if row.node in NODES else "step",
                "run_type": "llm" if row.model else "chain",
                "dotted_order": order + "." + _order(row.started_at, child),
                "start_time": row.started_at.isoformat(),
                "end_time": (row.started_at + timedelta(milliseconds=row.duration_ms)).isoformat(),
                "error": _error_category(row),
                "extra": {"metadata": metadata},
            }
        )
    return {"post": runs}


async def reserve(conn: AsyncConnection, run_id: UUID, trace_id: UUID, limit: int) -> bool:
    # Serialize the count and insert across workers. Failed sends consume a slot too.
    async with conn.transaction():
        await conn.execute("select pg_advisory_xact_lock(hashtext('artloupe.trace_exports'))")
        result = await conn.execute(
            """
            insert into ops.trace_exports(run_id,trace_id)
            select %s,%s where (select count(*) from ops.trace_exports
                where reserved_at >= date_trunc('month',now(),'UTC')) < %s
            on conflict do nothing returning trace_id
        """,
            (run_id, trace_id, limit),
        )
        return await result.fetchone() is not None


async def _send(feature: Feature, metrics: list[NodeMetric]) -> None:
    try:
        async with asyncio.timeout(8):
            key = resolve_secret("LANGSMITH_API_KEY")
            if not key:
                logger.warning("LangSmith key unavailable")
                return
            limit = get_settings().artloupe_trace_limit
            trace_id = uuid4()
            run_id = UUID(metrics[0].run_id)
            dsn = get_settings().ledger_database_url()
            async with await AsyncConnection.connect(dsn, connect_timeout=2) as conn:
                if not await reserve(conn, run_id, trace_id, limit):
                    return
            async with httpx.AsyncClient(
                base_url="https://api.smith.langchain.com",
                headers={"x-api-key": key},
                timeout=3,
                follow_redirects=False,
            ) as client:
                project = await client.get("/sessions", params={"name": "Art Loupe", "limit": 1})
                project.raise_for_status()
                session = project.json()[0]
                if session["name"] != "Art Loupe" or session.get("is_public"):
                    return
                workspace, project_id = UUID(session["tenant_id"]), UUID(session["id"])
                response = await client.post(
                    "/runs/batch", json=trace_payload(feature, metrics, trace_id)
                )
                response.raise_for_status()
            async with await AsyncConnection.connect(dsn, connect_timeout=2) as conn:
                await conn.execute(
                    "update ops.trace_exports set workspace_id=%s,project_id=%s where trace_id=%s",
                    (workspace, project_id, trace_id),
                )
    except Exception:
        # Never log the response body, connection details or exception message.
        logger.warning("Could not export LangSmith metadata")


def queue_trace(feature: Feature, metrics: list[NodeMetric]) -> None:
    if not metrics or not get_settings().artloupe_langsmith_enabled or running_in_ci():
        return
    if len(_PENDING) >= 16:
        logger.warning("Trace queue full")
        return
    task = asyncio.create_task(_send(feature, metrics))
    _PENDING.add(task)
    task.add_done_callback(_PENDING.discard)


async def drain_traces() -> None:
    if _PENDING:
        await asyncio.gather(*list(_PENDING), return_exceptions=True)
