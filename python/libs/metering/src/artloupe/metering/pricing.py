"""Estimated USD at standard API list rates per million tokens.

https://developers.openai.com/api/docs/pricing
Studio sends only text prompts to image generation. Its output is billed in image tokens.
Unknown models remain unpriced. Deterministic nodes have a known cost of zero.
"""

import json
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path

# Anthropic bills cached input at a fraction of the uncached rate, and charges a premium to
# write the cache. These are the published multipliers rather than separate columns, so a
# price change touches one number per model instead of four.
CACHE_READ_MULTIPLIER = Decimal("0.1")
CACHE_WRITE_MULTIPLIER = Decimal("1.25")

_PER_MILLION = Decimal(1_000_000)


@dataclass(frozen=True)
class ModelPrice:
    """List price for one model, in USD per million tokens."""

    input_per_mtok: Decimal
    output_per_mtok: Decimal
    cache_read_multiplier: Decimal = CACHE_READ_MULTIPLIER


def _openai_prices() -> dict[str, ModelPrice]:
    """Group stable IDs with their verified snapshots. Never guess rates for future IDs."""
    prices = {}
    for row in json.loads(Path(__file__).with_name("openai_prices.json").read_text()):
        rate = Decimal(row["input"])
        price = ModelPrice(rate, Decimal(row["output"]), Decimal(row["cached_input"]) / rate)
        for name in row["models"]:
            prices[name] = price
    return prices


MODEL_PRICES: dict[str, ModelPrice] = {
    **_openai_prices(),
    "mock:fixture-v1": ModelPrice(Decimal("0"), Decimal("0")),
    "claude-opus-5": ModelPrice(Decimal("5.00"), Decimal("25.00")),
    # Not assigned to any node. It is here because a server-side refusal fallback can answer a
    # request made to `claude-opus-5`, and the ledger prices the model that actually answered.
    # Without this row a fallback-served node would record as unpriced.
    "claude-opus-4-8": ModelPrice(Decimal("5.00"), Decimal("25.00")),
    "claude-sonnet-5": ModelPrice(Decimal("2.00"), Decimal("10.00")),
    "claude-haiku-4-5": ModelPrice(Decimal("1.00"), Decimal("5.00")),
}


def price_for(model: str | None) -> ModelPrice | None:
    """The list price for a model id, or `None` if it is not in the table."""
    if model is None:
        return None
    return MODEL_PRICES.get(model)


def estimate_cost_usd(
    model: str | None,
    *,
    input_tokens: int = 0,
    output_tokens: int = 0,
    cache_read_tokens: int = 0,
    cache_write_tokens: int = 0,
) -> Decimal | None:
    """Cost of one node's token usage.

    Returns `Decimal("0")` when `model` is `None` — a deterministic node genuinely spends
    nothing — and `None` when a model id is not in `MODEL_PRICES`, which means unpriced
    rather than free. Callers must render those two differently.
    """
    if model is None:
        return Decimal("0")

    price = MODEL_PRICES.get(model)
    if price is None:
        return None

    billable_input = (
        Decimal(input_tokens)
        + Decimal(cache_read_tokens) * price.cache_read_multiplier
        + Decimal(cache_write_tokens) * CACHE_WRITE_MULTIPLIER
    )
    return (
        billable_input * price.input_per_mtok + Decimal(output_tokens) * price.output_per_mtok
    ) / _PER_MILLION
