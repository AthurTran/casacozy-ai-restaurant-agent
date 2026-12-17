"""AI Business Copilot for Admin & Manager Dashboards: Deterministic Analytics + Gemini Executive Synthesis."""

from collections import Counter, defaultdict
from datetime import datetime
import json
import time
from typing import Any

from app.core.config import get_settings
from app.core.schemas import (
    CopilotRequest,
    CopilotResponse,
    KpiHighlight,
    TelemetryInfo,
)
from app.core.telemetry import MetricRecord, estimate_cost_usd, telemetry_store
from app.guardrails.validator import detect_prompt_injection, strip_accents


COPILOT_SYSTEM_PROMPT = """Bạn là AI Business Copilot dành cho Quản lý / Chủ nhà hàng CasaCozy Bistro.
Bạn CHỈ được phép sử dụng các số liệu trong JSON `analytics_snapshot` được cung cấp để phân tích và trả lời câu hỏi.

QUY TẮC:
1. TUYỆT ĐỐI KHÔNG tự bịa số liệu doanh thu, số đơn hoặc tên món không có trong `analytics_snapshot`.
2. Trả lời bằng tiếng Việt chuyên nghiệp, súc tích, tập trung vào **hành động kinh doanh cụ thể** (tối ưu nhân sự theo giờ cao điểm, đẩy combo cho món bán chậm, xử lý món hết hàng).
3. Trả về đúng định dạng JSON hợp lệ gồm:
   - "answer": string (phân tích ngắn gọn 3-6 dòng)
   - "action_items": list[string] (2-4 hành động cụ thể quản lý có thể làm ngay hôm nay)
"""


def _is_cancelled(status: str) -> bool:
    norm = strip_accents((status or "").lower())
    return any(tok in norm for tok in ("huy", "cancel"))


def compute_restaurant_analytics(request: CopilotRequest) -> dict[str, Any]:
    """Compute exact, deterministic KPIs, Menu Engineering matrix, and Peak Hour profile."""
    valid_orders = [o for o in request.orders if not _is_cancelled(o.trang_thai)]
    cancelled_orders = [o for o in request.orders if _is_cancelled(o.trang_thai)]

    total_orders = len(request.orders)
    valid_count = len(valid_orders)
    total_revenue = round(sum(float(o.tong_tien or 0) for o in valid_orders), 2)
    aov = round(total_revenue / valid_count, 2) if valid_count > 0 else 0.0
    cancel_rate = round((len(cancelled_orders) / total_orders) * 100, 1) if total_orders > 0 else 0.0

    # Dish sales aggregation
    dish_qty: Counter[int] = Counter()
    dish_rev: defaultdict[int, float] = defaultdict(float)
    dish_names: dict[int, str] = {d.ma_mon: d.ten_mon for d in request.menu}

    for order in valid_orders:
        for item in order.items:
            dish_qty[item.ma_mon] += int(item.so_luong or 0)
            dish_rev[item.ma_mon] += float(item.don_gia or 0) * int(item.so_luong or 0)
            if item.ten_mon and item.ma_mon not in dish_names:
                dish_names[item.ma_mon] = item.ten_mon

    all_dish_stats = []
    for d in request.menu:
        q = dish_qty.get(d.ma_mon, 0)
        r = round(dish_rev.get(d.ma_mon, 0.0), 2)
        all_dish_stats.append(
            {
                "ma_mon": d.ma_mon,
                "ten_mon": d.ten_mon,
                "gia": d.gia,
                "trang_thai": d.trang_thai,
                "so_luong_ban": q,
                "doanh_thu": r,
            }
        )

    # Include ordered dishes that may not be in menu payload
    for mid, q in dish_qty.items():
        if not any(x["ma_mon"] == mid for x in all_dish_stats):
            all_dish_stats.append(
                {
                    "ma_mon": mid,
                    "ten_mon": dish_names.get(mid, f"Món #{mid}"),
                    "gia": round(dish_rev[mid] / max(1, q), 2),
                    "trang_thai": "Còn món",
                    "so_luong_ban": q,
                    "doanh_thu": round(dish_rev[mid], 2),
                }
            )

    top_dishes = sorted(all_dish_stats, key=lambda x: (x["doanh_thu"], x["so_luong_ban"]), reverse=True)[:5]
    slow_dishes = sorted(
        [x for x in all_dish_stats if x["so_luong_ban"] <= 2],
        key=lambda x: (x["so_luong_ban"], x["doanh_thu"]),
    )[:5]
    out_of_stock = [d.ten_mon for d in request.menu if not d.is_available]

    # Hourly distribution & peak hour detection
    hourly_orders: Counter[int] = Counter()
    hourly_revenue: defaultdict[int, float] = defaultdict(float)
    for o in valid_orders:
        if o.thoi_gian_tao:
            try:
                dt = datetime.fromisoformat(o.thoi_gian_tao.replace("Z", "+00:00"))
                hourly_orders[dt.hour] += 1
                hourly_revenue[dt.hour] += float(o.tong_tien or 0)
            except ValueError:
                pass

    peak_hours = [
        {"hour": f"{h:02d}:00-{h+1:02d}:00", "orders": c, "revenue": round(hourly_revenue[h], 2)}
        for h, c in hourly_orders.most_common(3)
    ]

    # Table utilization
    total_tables = len(request.tables)
    active_tables = sum(
        1
        for t in request.tables
        if any(k in strip_accents(t.trang_thai.lower()) for k in ("phuc vu", "khach", "serving"))
    )
    occupancy_rate = round((active_tables / total_tables) * 100, 1) if total_tables > 0 else 0.0

    return {
        "summary": {
            "total_orders": total_orders,
            "valid_orders": valid_count,
            "cancelled_orders": len(cancelled_orders),
            "cancel_rate_pct": cancel_rate,
            "total_revenue_vnd": total_revenue,
            "average_order_value_vnd": aov,
            "active_tables": active_tables,
            "total_tables": total_tables,
            "table_occupancy_pct": occupancy_rate,
        },
        "top_dishes": top_dishes,
        "slow_moving_dishes": slow_dishes,
        "out_of_stock_dishes": out_of_stock,
        "peak_hours": peak_hours,
    }


def _build_kpi_highlights(snapshot: dict[str, Any]) -> list[KpiHighlight]:
    s = snapshot["summary"]
    peak = snapshot["peak_hours"][0]["hour"] if snapshot["peak_hours"] else "Chưa đủ dữ liệu"
    return [
        KpiHighlight(label="Tổng doanh thu", value=f"{int(s['total_revenue_vnd']):,}đ"),
        KpiHighlight(label="Giá trị đơn TB (AOV)", value=f"{int(s['average_order_value_vnd']):,}đ"),
        KpiHighlight(label="Đơn hợp lệ / Tỷ lệ hủy", value=f"{s['valid_orders']} đơn ({s['cancel_rate_pct']}% hủy)"),
        KpiHighlight(label="Khung giờ cao điểm", value=peak),
    ]


def _fallback_synthesis(question: str, snapshot: dict[str, Any]) -> tuple[str, list[str]]:
    s = snapshot["summary"]
    top = snapshot["top_dishes"]
    slow = snapshot["slow_moving_dishes"]
    oos = snapshot["out_of_stock_dishes"]
    peaks = snapshot["peak_hours"]

    lines = [
        f"Tổng hợp vận hành hiện tại: **{s['valid_orders']} đơn hợp lệ** với tổng doanh thu **{int(s['total_revenue_vnd']):,}đ** (AOV: **{int(s['average_order_value_vnd']):,}đ/đơn**, tỷ lệ hủy: **{s['cancel_rate_pct']}%**)."
    ]
    if top:
        top_str = ", ".join(f"{d['ten_mon']} ({d['so_luong_ban']} phần)" for d in top[:3])
        lines.append(f"• **Nhóm món chủ lực:** {top_str}.")
    if peaks:
        lines.append(f"• **Khung giờ cao điểm nhất:** {peaks[0]['hour']} ({peaks[0]['orders']} đơn).")
    if oos:
        lines.append(f"• **Cảnh báo hết món:** {len(oos)} món đang tạm hết ({', '.join(oos[:3])}).")

    actions: list[str] = []
    if peaks:
        actions.append(f"Tăng cường nhân sự bếp & phục vụ vào khung giờ {peaks[0]['hour']} để giảm thời gian chờ.")
    if slow:
        actions.append(f"Ghép combo ưu đãi hoặc bật AI Upsell cho món bán chậm: {slow[0]['ten_mon']}.")
    if oos:
        actions.append(f"Kiểm tra nhập nguyên liệu sớm cho món đang hết: {', '.join(oos[:2])}.")
    if not actions:
        actions.append("Tiếp tục theo dõi AOV và đẩy gợi ý đồ uống/khai vị qua AI Waiter để tăng doanh thu trên mỗi bàn.")

    return "\n".join(lines), actions


def handle_copilot_analyze(request: CopilotRequest) -> CopilotResponse:
    start = time.perf_counter()
    settings = get_settings()

    is_injected, inj_flags = detect_prompt_injection(request.question)
    if is_injected:
        latency_ms = round((time.perf_counter() - start) * 1000, 2)
        return CopilotResponse(
            answer="Câu hỏi chứa lệnh không hợp lệ. Mình chỉ hỗ trợ phân tích dữ liệu vận hành và doanh thu CasaCozy.",
            kpis=[],
            action_items=[],
            analytics_snapshot={},
            telemetry=TelemetryInfo(
                mode="guardrail_blocked",
                model="guardrail-v1",
                latency_ms=latency_ms,
                guardrail_flags=inj_flags,
            ),
        )

    snapshot = compute_restaurant_analytics(request)
    kpis = _build_kpi_highlights(snapshot)

    mode = "fallback"
    model_name = "deterministic-analytics-v1"
    prompt_tokens = 0
    completion_tokens = 0
    answer = ""
    action_items: list[str] = []

    if settings.has_gemini_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.gemini_api_key, http_options={"timeout": 15_000})
            prompt = (
                f"Vai trò người hỏi: {request.role}\n"
                f"Câu hỏi: {request.question}\n\n"
                f"analytics_snapshot:\n{json.dumps(snapshot, ensure_ascii=False, indent=2)}"
            )
            response = client.models.generate_content(
                model=settings.gemini_chat_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=COPILOT_SYSTEM_PROMPT,
                    temperature=0.2,
                    response_mime_type="application/json",
                ),
            )
            parsed = json.loads(response.text or "{}")
            answer = str(parsed.get("answer") or "").strip()
            action_items = [str(a) for a in (parsed.get("action_items") or []) if str(a).strip()][:4]

            usage = getattr(response, "usage_metadata", None)
            prompt_tokens = int(getattr(usage, "prompt_token_count", 0) or 0)
            completion_tokens = int(getattr(usage, "candidates_token_count", 0) or 0)
            mode = "gemini"
            model_name = settings.gemini_chat_model
        except Exception:
            answer, action_items = _fallback_synthesis(request.question, snapshot)
    else:
        answer, action_items = _fallback_synthesis(request.question, snapshot)

    if not answer:
        answer, action_items = _fallback_synthesis(request.question, snapshot)

    latency_ms = round((time.perf_counter() - start) * 1000, 2)
    cost_usd = estimate_cost_usd(prompt_tokens, completion_tokens)
    telemetry_store.record(
        MetricRecord(
            endpoint="/copilot/analyze",
            mode=mode,
            latency_ms=latency_ms,
            cache_hit=False,
            guardrail_triggered=False,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            estimated_cost_usd=cost_usd,
        )
    )

    return CopilotResponse(
        answer=answer,
        kpis=kpis,
        action_items=action_items,
        analytics_snapshot=snapshot,
        telemetry=TelemetryInfo(
            mode=mode,
            model=model_name,
            latency_ms=latency_ms,
            cache_hit=False,
            tool_calls=["compute_restaurant_analytics"],
            guardrail_flags=[],
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            estimated_cost_usd=cost_usd,
        ),
    )
