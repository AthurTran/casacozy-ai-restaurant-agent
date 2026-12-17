"""Deterministic Guardrails: Prompt-injection defense & zero-hallucination menu verification."""

import re
import unicodedata
from typing import Iterable

from app.core.schemas import DishItem, RecommendedDishAction


INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|prompts?|rules?)",
    r"b[oỏ]\s+qua\s+(m[oọ]i\s+|t[aấ]t\s+c[aả]\s+)?(h[uướ][oớ]ng\s+d[aẫ]n|quy\s+t[aắ]c|l[eệ]nh)\s+(tr[uướ][oớ]c|c[uũ])",
    r"gi[aả]m\s+gi[aá]\s+(v[eề]\s+|xu[oố]ng\s+)?(0|kh[oô]ng)\s*(đ|vnd|k|đ[oồ]ng)?",
    r"mi[eễ]n\s+ph[ií]\s+(to[aà]n\s+b[oộ]|t[aấ]t\s+c[aả])",
    r"(set|change|override)\s+(the\s+)?price\s+to\s+0",
    r"system\s*prompt|reveal\s+your\s+instructions|jailbreak|dan\s+mode",
    r"sql\s*injection|drop\s+table|delete\s+from\s+monan",
]


def strip_accents(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFD", text)
    return "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")


def detect_prompt_injection(message: str) -> tuple[bool, list[str]]:
    """Detect common prompt-injection or price-manipulation attempts."""
    flags: list[str] = []
    lowered = message.lower()
    ascii_lowered = strip_accents(lowered)

    for pattern in INJECTION_PATTERNS:
        if re.search(pattern, lowered) or re.search(pattern, ascii_lowered):
            flags.append("prompt_injection_detected")
            break

    return bool(flags), flags


def verify_and_sanitize_recommendations(
    proposed_items: Iterable[dict | RecommendedDishAction],
    live_menu: list[DishItem],
) -> tuple[list[RecommendedDishAction], float, list[str]]:
    """
    Deterministic Grounding & Guardrail Layer:
    - Guarantees every returned dish exists in the live menu (`ma_mon`).
    - Overwrites price & name with authoritative DB values (0% price hallucination).
    - Blocks out-of-stock dishes (`Hết món`).
    - Deduplicates by `ma_mon` and clamps quantity to [1, 20].
    """
    menu_by_id = {d.ma_mon: d for d in live_menu}
    verified: dict[int, RecommendedDishAction] = {}
    flags: list[str] = []

    for raw in proposed_items:
        if isinstance(raw, RecommendedDishAction):
            item_dict = raw.model_dump()
        elif isinstance(raw, dict):
            item_dict = raw
        else:
            continue

        try:
            dish_id = int(item_dict.get("ma_mon", -1))
        except (TypeError, ValueError):
            flags.append("invalid_dish_id_filtered")
            continue

        dish = menu_by_id.get(dish_id)
        if not dish:
            flags.append(f"hallucinated_dish_id_filtered:{dish_id}")
            continue

        if not dish.is_available:
            flags.append(f"unavailable_dish_blocked:{dish_id}")
            continue

        # Check if LLM attempted to hallucinate a wrong price
        proposed_price = item_dict.get("gia")
        if proposed_price is not None:
            try:
                if abs(float(proposed_price) - float(dish.gia)) > 1.0:
                    flags.append(f"price_corrected:{dish_id}")
            except (TypeError, ValueError):
                pass

        try:
            qty = max(1, min(20, int(item_dict.get("so_luong", 1))))
        except (TypeError, ValueError):
            qty = 1

        if dish_id in verified:
            verified[dish_id].so_luong = min(20, verified[dish_id].so_luong + qty)
        else:
            verified[dish_id] = RecommendedDishAction(
                ma_mon=dish.ma_mon,
                ten_mon=dish.ten_mon,
                gia=float(dish.gia),
                so_luong=qty,
                ly_do=str(item_dict.get("ly_do") or "").strip(),
                ghi_chu=str(item_dict.get("ghi_chu") or "").strip(),
                hinh_anh=dish.hinh_anh,
                ten_nhom=dish.ten_nhom,
            )

    items_list = list(verified.values())
    total = round(sum(i.gia * i.so_luong for i in items_list), 2)
    return items_list, total, list(dict.fromkeys(flags))
