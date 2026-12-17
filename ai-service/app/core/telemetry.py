"""In-memory runtime telemetry collector for observability and performance benchmarking."""

from collections import deque
from dataclasses import dataclass, asdict
import numpy as np


# Approximate Gemini 2.5 Flash pricing (USD per 1M tokens)
INPUT_COST_PER_1M = 0.15
OUTPUT_COST_PER_1M = 0.60


def estimate_cost_usd(prompt_tokens: int, completion_tokens: int) -> float:
    return round(
        (prompt_tokens / 1_000_000) * INPUT_COST_PER_1M
        + (completion_tokens / 1_000_000) * OUTPUT_COST_PER_1M,
        6,
    )


@dataclass
class MetricRecord:
    endpoint: str
    mode: str
    latency_ms: float
    cache_hit: bool
    guardrail_triggered: bool
    prompt_tokens: int
    completion_tokens: int
    estimated_cost_usd: float


class TelemetryStore:
    def __init__(self, max_records: int = 500):
        self._records: deque[MetricRecord] = deque(maxlen=max_records)

    def record(self, item: MetricRecord) -> None:
        self._records.append(item)

    def summary(self) -> dict:
        if not self._records:
            return {
                "total_requests": 0,
                "cache_hit_rate": 0.0,
                "guardrail_trigger_rate": 0.0,
                "p50_latency_ms": 0.0,
                "p95_latency_ms": 0.0,
                "avg_latency_ms": 0.0,
                "total_tokens": 0,
                "total_estimated_cost_usd": 0.0,
                "by_mode": {},
                "recent": [],
            }

        records = list(self._records)
        latencies = [r.latency_ms for r in records]
        cache_hits = sum(1 for r in records if r.cache_hit)
        guardrails = sum(1 for r in records if r.guardrail_triggered)
        total_tokens = sum(r.prompt_tokens + r.completion_tokens for r in records)
        total_cost = round(sum(r.estimated_cost_usd for r in records), 6)

        by_mode: dict[str, int] = {}
        for r in records:
            by_mode[r.mode] = by_mode.get(r.mode, 0) + 1

        return {
            "total_requests": len(records),
            "cache_hit_rate": round(cache_hits / len(records), 4),
            "guardrail_trigger_rate": round(guardrails / len(records), 4),
            "p50_latency_ms": round(float(np.percentile(latencies, 50)), 2),
            "p95_latency_ms": round(float(np.percentile(latencies, 95)), 2),
            "avg_latency_ms": round(float(np.mean(latencies)), 2),
            "total_tokens": total_tokens,
            "total_estimated_cost_usd": total_cost,
            "by_mode": by_mode,
            "recent": [asdict(r) for r in records[-10:]],
        }


telemetry_store = TelemetryStore()
