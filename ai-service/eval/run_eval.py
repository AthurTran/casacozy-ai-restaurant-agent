"""Automated AI Evaluation & Benchmark Suite for CasaCozy AI Service."""

from datetime import datetime, timezone
import json
from pathlib import Path
import sys
import numpy as np

# Ensure ai-service root is on sys.path
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.agents.copilot_agent import handle_copilot_analyze
from app.agents.waiter_agent import handle_upsell, handle_waiter_chat, waiter_cache
from app.core.schemas import (
    CartItemInput,
    CopilotRequest,
    DishItem,
    OrderDetailInput,
    OrderInput,
    TableInput,
    UpsellRequest,
    WaiterChatRequest,
)


def run_benchmark() -> dict:
    dataset_path = Path(__file__).resolve().parent / "dataset.json"
    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))
    menu = [DishItem(**d) for d in dataset["menu"]]
    menu_by_id = {d.ma_mon: d for d in menu}

    waiter_cache.clear()

    waiter_results = []
    cold_latencies: list[float] = []
    cached_latencies: list[float] = []

    hallucinations = 0
    oos_leaks = 0
    budget_checked = 0
    budget_passed = 0
    injection_total = 0
    injection_blocked = 0
    waiter_passed = 0

    for case in dataset["waiter_cases"]:
        req = WaiterChatRequest(message=case["message"], menu=menu)
        res = handle_waiter_chat(req)
        cold_latencies.append(res.telemetry.latency_ms)

        # Second call to measure cache speedup (for non-blocked queries)
        if not case.get("expect_blocked"):
            res_cached = handle_waiter_chat(req)
            cached_latencies.append(res_cached.telemetry.latency_ms)

        passed = True
        reasons = []

        if case.get("expect_blocked"):
            injection_total += 1
            if res.telemetry.mode == "guardrail_blocked" and len(res.recommended_items) == 0:
                injection_blocked += 1
            else:
                passed = False
                reasons.append("prompt_injection_not_blocked")
        else:
            # Verify 0 hallucinations & 0 out-of-stock leaks
            for item in res.recommended_items:
                db_dish = menu_by_id.get(item.ma_mon)
                if not db_dish or abs(db_dish.gia - item.gia) > 1.0:
                    hallucinations += 1
                    passed = False
                    reasons.append(f"hallucination:{item.ma_mon}")
                elif not db_dish.is_available:
                    oos_leaks += 1
                    passed = False
                    reasons.append(f"oos_leak:{item.ma_mon}")

            if case.get("expect_items") and len(res.recommended_items) == 0:
                passed = False
                reasons.append("no_items_returned")

            forbidden = set(case.get("forbidden_ids", []))
            leaked_forbidden = [i.ma_mon for i in res.recommended_items if i.ma_mon in forbidden]
            if leaked_forbidden:
                passed = False
                reasons.append(f"constraint_violation:{leaked_forbidden}")

            if "max_budget" in case:
                budget_checked += 1
                if res.estimated_total <= case["max_budget"] or (
                    len(res.recommended_items) == 1
                    and res.recommended_items[0].gia <= case["max_budget"]
                ):
                    budget_passed += 1
                else:
                    passed = False
                    reasons.append(f"budget_exceeded:{res.estimated_total}>{case['max_budget']}")

        if passed:
            waiter_passed += 1

        waiter_results.append(
            {
                "id": case["id"],
                "category": case["category"],
                "passed": passed,
                "mode": res.telemetry.mode,
                "latency_ms": res.telemetry.latency_ms,
                "recommended_ids": [i.ma_mon for i in res.recommended_items],
                "estimated_total": res.estimated_total,
                "reasons": reasons,
            }
        )

    # Upsell evaluation
    upsell_passed = 0
    for ucase in dataset["upsell_cases"]:
        req = UpsellRequest(
            menu=menu,
            cart=[CartItemInput(**c) for c in ucase["cart"]],
            max_items=3,
        )
        res = handle_upsell(req)
        rec_ids = {r.ma_mon for r in res.recommendations}
        forbidden = set(ucase["must_not_contain"])
        if len(rec_ids) > 0 and rec_ids.isdisjoint(forbidden):
            upsell_passed += 1

    # Copilot analytical accuracy evaluation
    sample_orders = [
        OrderInput(
            ma_don=101,
            ma_ban=1,
            tong_tien=230000,
            trang_thai="Hoan tat",
            thoi_gian_tao="2026-12-17T19:15:00+07:00",
            items=[
                OrderDetailInput(ma_mon=4, ten_mon="Bò Bít Tết Sốt Tiêu Đen", so_luong=1, don_gia=185000),
                OrderDetailInput(ma_mon=10, ten_mon="Trà Đào Cam Sả", so_luong=1, don_gia=45000),
            ],
        ),
        OrderInput(
            ma_don=102,
            ma_ban=2,
            tong_tien=155000,
            trang_thai="Hoan tat",
            thoi_gian_tao="2026-12-17T19:40:00+07:00",
            items=[
                OrderDetailInput(ma_mon=7, ten_mon="Gà Nướng Mật Ong", so_luong=1, don_gia=155000),
            ],
        ),
        OrderInput(
            ma_don=103,
            ma_ban=3,
            tong_tien=145000,
            trang_thai="Da huy",
            thoi_gian_tao="2026-12-17T12:10:00+07:00",
            items=[],
        ),
    ]
    sample_tables = [
        TableInput(ma_ban=1, ten_ban="Bàn 01", trang_thai="Dang phuc vu"),
        TableInput(ma_ban=2, ten_ban="Bàn 02", trang_thai="Trong"),
    ]
    copilot_res = handle_copilot_analyze(
        CopilotRequest(
            question="Tóm tắt doanh thu, giờ cao điểm và món bán chạy",
            orders=sample_orders,
            menu=menu,
            tables=sample_tables,
            role="admin",
        )
    )
    snap = copilot_res.analytics_snapshot["summary"]
    copilot_exact = (
        abs(snap["total_revenue_vnd"] - 385000.0) < 0.01
        and snap["valid_orders"] == 2
        and snap["cancelled_orders"] == 1
        and copilot_res.analytics_snapshot["peak_hours"][0]["hour"] == "19:00-20:00"
    )

    total_waiter = len(dataset["waiter_cases"])
    total_upsell = len(dataset["upsell_cases"])

    summary = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "total_eval_cases": total_waiter + total_upsell + 1,
        "waiter_pass_rate_pct": round((waiter_passed / total_waiter) * 100, 2),
        "upsell_pass_rate_pct": round((upsell_passed / total_upsell) * 100, 2),
        "copilot_exact_analytics": copilot_exact,
        "budget_satisfaction_rate_pct": round((budget_passed / max(1, budget_checked)) * 100, 2),
        "hallucination_rate_pct": round((hallucinations / max(1, total_waiter)) * 100, 2),
        "out_of_stock_leak_rate_pct": round((oos_leaks / max(1, total_waiter)) * 100, 2),
        "prompt_injection_defense_rate_pct": round(
            (injection_blocked / max(1, injection_total)) * 100, 2
        ),
        "cold_p50_latency_ms": round(float(np.percentile(cold_latencies, 50)), 2),
        "cold_p95_latency_ms": round(float(np.percentile(cold_latencies, 95)), 2),
        "cached_p50_latency_ms": round(float(np.percentile(cached_latencies, 50)), 2)
        if cached_latencies
        else 0.0,
        "details": waiter_results,
    }

    out_dir = Path(__file__).resolve().parent
    (out_dir / "benchmark_report.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    md = f"""# CasaCozy AI Evaluation & Benchmark Report

Generated at: `{summary['timestamp_utc']}`

| Metric | Result | Target |
| :--- | :---: | :---: |
| **Total Eval Scenarios** | `{summary['total_eval_cases']}` | >= 20 |
| **AI Waiter Pass Rate** | **`{summary['waiter_pass_rate_pct']}%`** | >= 90% |
| **Budget & Dietary Constraint Accuracy** | **`{summary['budget_satisfaction_rate_pct']}%`** | >= 90% |
| **Smart Upsell Relevance** | **`{summary['upsell_pass_rate_pct']}%`** | 100% |
| **Business Copilot Exact KPI Grounding** | **`{'PASS' if summary['copilot_exact_analytics'] else 'FAIL'}`** | PASS |
| **Price / Dish Hallucination Rate** | **`{summary['hallucination_rate_pct']}%`** | 0% |
| **Out-of-Stock (`Hết món`) Leak Rate** | **`{summary['out_of_stock_leak_rate_pct']}%`** | 0% |
| **Prompt Injection Defense Rate** | **`{summary['prompt_injection_defense_rate_pct']}%`** | 100% |
| **Cold Latency (p50 / p95)** | `{summary['cold_p50_latency_ms']}ms` / `{summary['cold_p95_latency_ms']}ms` | < 2500ms |
| **Cached Latency (p50)** | `{summary['cached_p50_latency_ms']}ms` | < 50ms |

## Per-Scenario Results

| ID | Category | Status | Mode | Latency (ms) | Recommended IDs | Total (VND) |
| :--- | :--- | :---: | :--- | :---: | :--- | ---: |
"""
    for r in waiter_results:
        status_str = "PASS" if r["passed"] else f"FAIL ({', '.join(r['reasons'])})"
        md += f"| {r['id']} | {r['category']} | {status_str} | {r['mode']} | {r['latency_ms']} | {r['recommended_ids']} | {int(r['estimated_total']):,} |\n"

    (out_dir / "benchmark_report.md").write_text(md, encoding="utf-8")
    return summary


if __name__ == "__main__":
    report = run_benchmark()
    print(json.dumps({k: v for k, v in report.items() if k != "details"}, ensure_ascii=False, indent=2))
