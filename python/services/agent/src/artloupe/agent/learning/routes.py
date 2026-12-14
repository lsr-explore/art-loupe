"""Authenticated bounded learning requests; no artist data or history is persisted."""

import asyncio
import logging
from uuid import uuid4

import httpx
from fastapi import APIRouter, HTTPException

from artloupe.agent.ai.contracts import ProviderUnavailable
from artloupe.agent.ai.factory import task_client
from artloupe.agent.ai.mock_learning import mock_index
from artloupe.agent.ai.registry import ConfigurationError
from artloupe.agent.ai.resolver import resolve_task
from artloupe.agent.inspiration_rate_limit import RateLimiter
from artloupe.agent.inspiration_routes import Searcher
from artloupe.agent.learning.answering import AnswerUnavailable, evidence_gap, synthesize, usable
from artloupe.agent.learning.embeddings import embed
from artloupe.agent.learning.models import Answer, Question
from artloupe.agent.learning.retrieval import CorpusUnavailable, configured_index, retrieval_query
from artloupe.agent.trace_export import queue_trace
from artloupe.auth.dependencies import HttpClient
from artloupe.config import SecretUnavailable
from artloupe.metering import (
    BudgetExceeded,
    RunGuards,
    RunRecorder,
    get_metrics_sink,
    record_usage,
    use_recorder,
)

router = APIRouter()
limiter = RateLimiter(burst=3, refill_per_second=1 / 20)
logger = logging.getLogger(__name__)
METRICS_TIMEOUT_SECONDS = 0.5
# Reserve time for the proxy and optional telemetry inside Studio's 60-second timeout.
WORK_TIMEOUT_SECONDS = 55.0


@router.post("/learning/ask", response_model=Answer)
async def ask(question: Question, user: Searcher, client: HttpClient) -> Answer:
    if retry_after := limiter.acquire(user.subject):
        raise HTTPException(
            429, "Too many learning questions.", headers={"Retry-After": str(retry_after)}
        )
    # Separate chat recorder and ceiling: never uses a project plan's credit ledger.
    recorder = RunRecorder(str(uuid4()), user.subject, RunGuards(3, 1, 60, 20000))
    try:
        async with asyncio.timeout(WORK_TIMEOUT_SECONDS):
            with use_recorder(recorder):
                mocked_answer = resolve_task("learning-answer").model.provider == "mock"
                index = mock_index() if mocked_answer else await asyncio.to_thread(configured_index)
                mode = (
                    "hybrid"
                    if index.vectors is not None
                    and resolve_task("learning-embeddings").model.provider != "mock"
                    else "keyword"
                )
                embedding_tokens = 0
                query = retrieval_query(question)
                async with recorder.node("learning-retrieval"):
                    vector = None
                    if mode == "hybrid":
                        vectors, embedding_tokens = await embed(client, [query])
                        vector = vectors[0]
                        record_usage(model="text-embedding-3-small", input_tokens=embedding_tokens)
                    passages = await asyncio.to_thread(
                        index.search, query, vector, locale=question.locale
                    )
                passages = usable(passages)
                if not passages:
                    result = evidence_gap(question, mode, index.version)
                    result.usage.embedding_tokens = embedding_tokens
                    return result
                async with recorder.node("learning-answer"):
                    result = await synthesize(
                        await asyncio.to_thread(task_client, "learning-answer"),
                        question,
                        passages,
                        mode,
                        index.version,
                        embedding_tokens,
                    )
                return result
    except BudgetExceeded as error:
        raise HTTPException(413, "Learning question exceeded its token limit.") from error
    except (CorpusUnavailable, SecretUnavailable, ConfigurationError) as error:
        logger.warning("Learning is not configured: %s", type(error).__name__)
        raise HTTPException(503, "Learning is not configured.") from error
    except (ProviderUnavailable, httpx.HTTPError, AnswerUnavailable, ValueError) as error:
        logger.warning("Learning upstream failed: %s", type(error).__name__)
        raise HTTPException(502, "Learning is temporarily unavailable.") from error
    except TimeoutError as error:
        raise HTTPException(504, "Learning timed out.") from error
    finally:
        queue_trace("Learning", recorder.metrics)
        # Operational telemetry only, never prompts, excerpts, or artist history in logs.
        logger.info(
            "Learning request finished",
            extra={
                "run_id": recorder.run_id,
                "input_tokens": sum(part.input_tokens for part in recorder.metrics),
                "output_tokens": sum(part.output_tokens for part in recorder.metrics),
            },
        )

        try:
            async with asyncio.timeout(METRICS_TIMEOUT_SECONDS):
                await get_metrics_sink().flush(recorder.metrics)
        except Exception:
            logger.warning("Could not store learning telemetry", extra={"run_id": recorder.run_id})
