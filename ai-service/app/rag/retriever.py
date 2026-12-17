"""Hybrid RAG Retriever: Dense Gemini Embeddings + Vietnamese Lexical BM25 + Constraint Filtering."""

import math
import re
from typing import Optional

import numpy as np

from app.core.config import get_settings
from app.core.schemas import DishItem
from app.guardrails.validator import strip_accents


DIETARY_KEYWORDS = {
    "chay": ["chay", "rau", "nam", "dau hu", "salad", "cu qua", "trai cay", "tra", "nuoc ep"],
    "khong_cay": ["cay", "ot", "sate", "sa te", "tieu xanh", "kim chi", "thai", "tom yum"],
    "hai_san": ["tom", "cua", "muc", "ca", "ngao", "so", "hau", "hai san", "bach tuoc"],
    "thit_bo": ["bo", "beef", "bit tet", "steak"],
    "do_uong": ["tra", "nuoc", "bia", "cafe", "ca phe", "sinh to", "ep", "soda", "cocktail", "ruou", "do uong", "thuc uong"],
    "khai_vi": ["khai vi", "salad", "goi", "sup", "khoai tay", "nem", "cha gio", "banh mi"],
    "trang_mieng": ["trang mieng", "kem", "banh ngot", "che", "pudding", "flan", "trai cay"],
}


def tokenize_vi(text: str) -> list[str]:
    clean = strip_accents(text.lower())
    return re.findall(r"[a-z0-9]+", clean)


def dish_to_document(dish: DishItem) -> str:
    parts = [
        dish.ten_mon,
        dish.ten_nhom or "",
        dish.mo_ta or "",
        f"gia {int(dish.gia)} vnd",
        dish.trang_thai,
    ]
    return " ".join(p for p in parts if p).strip()


class HybridMenuRetriever:
    """
    Combines:
    1. Lexical BM25-style scoring (accent-insensitive Vietnamese tokenization)
    2. Dense cosine similarity via Gemini Embeddings (when GEMINI_API_KEY is available)
    3. Hard metadata filters (availability, max_price, category, allergy exclusions)
    """

    def __init__(self) -> None:
        self._embed_cache: dict[str, np.ndarray] = {}
        self._client = None

    def _get_genai_client(self):
        settings = get_settings()
        if not settings.has_gemini_key:
            return None
        if self._client is None:
            try:
                from google import genai
                self._client = genai.Client(api_key=settings.gemini_api_key, http_options={"timeout": 10_000})
            except Exception:
                return None
        return self._client

    def _embed_texts(self, texts: list[str]) -> Optional[list[np.ndarray]]:
        client = self._get_genai_client()
        if client is None:
            return None

        settings = get_settings()
        missing = [t for t in texts if t not in self._embed_cache]
        if missing:
            try:
                response = client.models.embed_content(
                    model=settings.gemini_embed_model,
                    contents=missing,
                )
                embeddings = getattr(response, "embeddings", None) or []
                for text, emb in zip(missing, embeddings):
                    vec = np.array(emb.values, dtype=np.float32)
                    norm = np.linalg.norm(vec)
                    if norm > 0:
                        vec = vec / norm
                    self._embed_cache[text] = vec
            except Exception:
                return None

        result = []
        for t in texts:
            vec = self._embed_cache.get(t)
            if vec is None:
                return None
            result.append(vec)
        return result

    @staticmethod
    def _matches_exclusion(dish: DishItem, exclude_keywords: list[str]) -> bool:
        if not exclude_keywords:
            return False
        doc = strip_accents(dish_to_document(dish).lower())
        for kw in exclude_keywords:
            norm_kw = strip_accents(kw.strip().lower())
            if not norm_kw:
                continue
            # Expand common allergy/dietary terms
            if norm_kw in ("cay", "ot"):
                if any(tok in doc for tok in DIETARY_KEYWORDS["khong_cay"]):
                    return True
            elif norm_kw in ("hai san", "seafood"):
                if any(tok in doc for tok in DIETARY_KEYWORDS["hai_san"]):
                    return True
            elif norm_kw in doc:
                return True
        return False

    @staticmethod
    def _is_vegetarian_dish(dish: DishItem) -> bool:
        doc = strip_accents(dish_to_document(dish).lower())
        meat_tokens = ["bo", "ga", "heo", "lon", "vit", "tom", "cua", "muc", "ca", "hai san", "suon", "thit", "xuc xich", "beef", "pork", "chicken"]
        if any(re.search(rf"\b{tok}\b", doc) for tok in meat_tokens):
            return False
        if any(tok in doc for tok in DIETARY_KEYWORDS["chay"]):
            return True
        return False

    def search(
        self,
        menu: list[DishItem],
        query: str = "",
        max_price: Optional[float] = None,
        min_price: Optional[float] = None,
        category: Optional[str] = None,
        exclude_keywords: Optional[list[str]] = None,
        vegetarian_only: bool = False,
        only_available: bool = True,
        top_k: int = 8,
    ) -> list[dict]:
        """Hybrid search returning ranked dishes with retrieval scores."""
        candidates: list[DishItem] = []
        norm_cat = strip_accents(category.lower()) if category else None

        for dish in menu:
            if only_available and not dish.is_available:
                continue
            if max_price is not None and dish.gia > max_price:
                continue
            if min_price is not None and dish.gia < min_price:
                continue
            if norm_cat:
                dish_cat = strip_accents((dish.ten_nhom or "").lower())
                if norm_cat not in dish_cat:
                    continue
            if exclude_keywords and self._matches_exclusion(dish, exclude_keywords):
                continue
            if vegetarian_only and not self._is_vegetarian_dish(dish):
                continue
            candidates.append(dish)

        if not candidates:
            return []

        if not query.strip():
            return [
                {
                    "dish": d,
                    "score": 1.0,
                    "lexical_score": 1.0,
                    "dense_score": 0.0,
                }
                for d in candidates[:top_k]
            ]

        # 1. Lexical BM25-like scoring
        q_tokens = tokenize_vi(query)
        docs_tokens = [tokenize_vi(dish_to_document(d)) for d in candidates]
        avg_dl = sum(len(dt) for dt in docs_tokens) / max(1, len(docs_tokens))
        n_docs = len(candidates)

        df: dict[str, int] = {}
        for dt in docs_tokens:
            for tok in set(dt):
                df[tok] = df.get(tok, 0) + 1

        lexical_scores: list[float] = []
        for dt in docs_tokens:
            score = 0.0
            dl = len(dt)
            for tok in q_tokens:
                tf = dt.count(tok)
                if tf == 0:
                    # Partial substring bonus for Vietnamese compounds
                    if any(tok in dtok for dtok in dt):
                        tf = 0.5
                    else:
                        continue
                idf = math.log(1 + (n_docs - df.get(tok, 0) + 0.5) / (df.get(tok, 0) + 0.5))
                k1, b = 1.2, 0.75
                score += idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * dl / max(1.0, avg_dl)))
            lexical_scores.append(score)

        max_lex = max(lexical_scores) if lexical_scores else 1.0
        norm_lex = [s / max_lex if max_lex > 0 else 0.0 for s in lexical_scores]

        # 2. Dense vector similarity (if Gemini embedding available)
        dense_scores = [0.0] * len(candidates)
        texts = [query] + [dish_to_document(d) for d in candidates]
        vecs = self._embed_texts(texts)
        if vecs and len(vecs) == len(texts):
            q_vec = vecs[0]
            for idx, d_vec in enumerate(vecs[1:]):
                dense_scores[idx] = max(0.0, float(np.dot(q_vec, d_vec)))

        use_dense = any(s > 0 for s in dense_scores)
        results = []
        for idx, dish in enumerate(candidates):
            final_score = (
                0.55 * dense_scores[idx] + 0.45 * norm_lex[idx]
                if use_dense
                else norm_lex[idx]
            )
            results.append(
                {
                    "dish": dish,
                    "score": round(final_score, 4),
                    "lexical_score": round(norm_lex[idx], 4),
                    "dense_score": round(dense_scores[idx], 4),
                }
            )

        results.sort(key=lambda r: (r["score"], -r["dish"].gia), reverse=True)
        return results[:top_k]

    def build_combo(
        self,
        menu: list[DishItem],
        num_people: int = 2,
        total_budget: Optional[float] = None,
        exclude_keywords: Optional[list[str]] = None,
        include_vegetarian: bool = False,
        only_available: bool = True,
    ) -> list[dict]:
        """Deterministic budget-aware combo builder across categories (appetizer + mains + drinks)."""
        available = [
            d for d in menu
            if (not only_available or d.is_available)
            and not self._matches_exclusion(d, exclude_keywords or [])
        ]
        if not available:
            return []

        def is_drink(d: DishItem) -> bool:
            txt = strip_accents(f"{d.ten_nhom or ''} {d.ten_mon}".lower())
            return any(tok in txt for tok in DIETARY_KEYWORDS["do_uong"])

        def is_appetizer(d: DishItem) -> bool:
            txt = strip_accents(f"{d.ten_nhom or ''} {d.ten_mon}".lower())
            return any(tok in txt for tok in DIETARY_KEYWORDS["khai_vi"])

        drinks = sorted([d for d in available if is_drink(d)], key=lambda x: x.gia)
        appetizers = sorted([d for d in available if is_appetizer(d) and not is_drink(d)], key=lambda x: x.gia)
        mains = sorted([d for d in available if not is_drink(d) and not is_appetizer(d)], key=lambda x: x.gia)

        budget = total_budget if total_budget and total_budget > 0 else num_people * 150_000
        selected: list[dict] = []
        spent = 0.0
        used_ids: set[int] = set()

        def try_add(dish: DishItem, qty: int, reason: str) -> bool:
            nonlocal spent
            cost = dish.gia * qty
            if dish.ma_mon in used_ids:
                return False
            if spent + cost <= budget:
                selected.append(
                    {
                        "ma_mon": dish.ma_mon,
                        "ten_mon": dish.ten_mon,
                        "gia": dish.gia,
                        "so_luong": qty,
                        "ly_do": reason,
                    }
                )
                used_ids.add(dish.ma_mon)
                spent += cost
                return True
            return False

        # 1. Vegetarian option if requested
        if include_vegetarian:
            veg_dishes = [d for d in available if self._is_vegetarian_dish(d) and not is_drink(d)]
            for vd in veg_dishes[:2]:
                if try_add(vd, 1, "Phù hợp thành viên ăn chay"):
                    break

        # 2. Appetizer
        if appetizers:
            try_add(appetizers[len(appetizers) // 2], 1, "Món khai vị mở đầu cho nhóm")

        # 3. Mains (target ~1 main per 1-2 people)
        target_mains = max(1, min(len(mains), max(2, num_people - (1 if include_vegetarian else 0))))
        # Pick balanced price mains
        for m in mains:
            if len([s for s in selected if s["ma_mon"] in {x.ma_mon for x in mains}]) >= target_mains:
                break
            try_add(m, 1, "Món chính cân đối ngân sách")

        # 4. Drinks
        if drinks:
            drink = drinks[0]
            affordable_qty = min(num_people, int((budget - spent) // max(1.0, drink.gia)))
            if affordable_qty >= 1:
                try_add(drink, affordable_qty, f"Đồ uống giải khát cho {affordable_qty} người")

        # Fallback: if budget is very tight and nothing added, pick cheapest available dish
        if not selected:
            cheapest = min(available, key=lambda d: d.gia)
            selected.append(
                {
                    "ma_mon": cheapest.ma_mon,
                    "ten_mon": cheapest.ten_mon,
                    "gia": cheapest.gia,
                    "so_luong": 1,
                    "ly_do": "Món có mức giá tốt nhất trong thực đơn",
                }
            )

        return selected


menu_retriever = HybridMenuRetriever()
