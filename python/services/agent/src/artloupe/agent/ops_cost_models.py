"""The cost report the operations dashboard renders. Mirrored by `@artloupe/schemas/ops-cost`.

Cost is split in two on every grouping, because a null `cost_usd` means unpriced, not free.
`priced_cost_usd` sums only the rows that carry a price, and `unpriced_rows` counts the rest.
A total with any unpriced row is a lower bound, and the panel says so rather than showing it
as a complete figure.
"""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, PlainSerializer

CostWindow = Literal["24h", "7d", "30d"]

# The number of most recent runs the report lists. `run_count` carries the full figure.
RECENT_RUNS_LIMIT = 50


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# Decimal defaults to scientific notation below a microdollar. The web contract
# uses fixed-point strings so even a single embedding token survives parsing.
USD = Annotated[
    Decimal, PlainSerializer(lambda value: format(value, "f"), return_type=str, when_used="json")
]


class CostTotals(_Strict):
    """What one grouping spent. Every grouping in the report carries the same fields."""

    node_executions: int = Field(ge=0)
    # Executions with `attempt > 1`. A resumed run re-executes the node holding `interrupt()`,
    # and this is the only place that second charge is visible.
    reexecutions: int = Field(ge=0)
    priced_cost_usd: USD = Field(ge=0)
    unpriced_rows: int = Field(ge=0)
    input_tokens: int = Field(ge=0)
    output_tokens: int = Field(ge=0)
    cache_read_tokens: int = Field(ge=0)
    cache_write_tokens: int = Field(ge=0)
    duration_ms: int = Field(ge=0)


class ModelCost(CostTotals):
    # Null for deterministic nodes, which call no model.
    model: str | None


class FeatureCost(CostTotals):
    feature: Literal["projects", "learning", "worksheets", "dice", "critique"]


class ModelBinding(_Strict):
    task: str
    provider: str
    model: str


class NodeCost(CostTotals):
    node: str


class RunCost(CostTotals):
    run_id: str
    started_at: AwareDatetime


class CostReport(_Strict):
    window: CostWindow
    since: AwareDatetime
    generated_at: AwareDatetime
    run_count: int = Field(ge=0)
    totals: CostTotals
    by_model: list[ModelCost]
    by_feature: list[FeatureCost] = Field(default_factory=list)
    active_models: list[ModelBinding] = Field(default_factory=list)
    by_node: list[NodeCost]
    # The most recent runs first, at most RECENT_RUNS_LIMIT of them.
    recent_runs: list[RunCost] = Field(max_length=RECENT_RUNS_LIMIT)
