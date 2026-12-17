"""Pydantic request and response schemas for CasaCozy AI Service."""

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class DishItem(BaseModel):
    ma_mon: int
    ten_mon: str
    gia: float
    trang_thai: str = "Còn món"
    mo_ta: Optional[str] = None
    hinh_anh: Optional[str] = None
    ma_nhom: Optional[int] = None
    ten_nhom: Optional[str] = None

    @property
    def is_available(self) -> bool:
        status = (self.trang_thai or "").strip().lower()
        unavailable_tokens = ("hết", "het", "ngừng", "ngung", "out", "unavailable", "tam ngung")
        return not any(tok in status for tok in unavailable_tokens)


class CartItemInput(BaseModel):
    ma_mon: int
    ten_mon: Optional[str] = None
    so_luong: int = 1
    gia: Optional[float] = None


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class WaiterChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1200)
    menu: list[DishItem] = Field(default_factory=list)
    cart: list[CartItemInput] = Field(default_factory=list)
    history: list[ChatMessage] = Field(default_factory=list)
    table_name: Optional[str] = None


class RecommendedDishAction(BaseModel):
    ma_mon: int
    ten_mon: str
    gia: float
    so_luong: int = 1
    ly_do: str = ""
    ghi_chu: str = ""
    hinh_anh: Optional[str] = None
    ten_nhom: Optional[str] = None


class TelemetryInfo(BaseModel):
    mode: Literal["gemini", "fallback", "guardrail_blocked"]
    model: str
    latency_ms: float
    cache_hit: bool = False
    tool_calls: list[str] = Field(default_factory=list)
    guardrail_flags: list[str] = Field(default_factory=list)
    prompt_tokens: int = 0
    completion_tokens: int = 0
    estimated_cost_usd: float = 0.0


class WaiterChatResponse(BaseModel):
    reply: str
    recommended_items: list[RecommendedDishAction] = Field(default_factory=list)
    estimated_total: float = 0.0
    follow_up_suggestions: list[str] = Field(default_factory=list)
    telemetry: TelemetryInfo


class UpsellRequest(BaseModel):
    menu: list[DishItem] = Field(default_factory=list)
    cart: list[CartItemInput] = Field(default_factory=list)
    max_items: int = Field(default=3, ge=1, le=6)


class UpsellResponse(BaseModel):
    headline: str
    recommendations: list[RecommendedDishAction] = Field(default_factory=list)
    telemetry: TelemetryInfo


class OrderDetailInput(BaseModel):
    ma_mon: int
    ten_mon: Optional[str] = None
    so_luong: int = 1
    don_gia: float = 0.0


class OrderInput(BaseModel):
    ma_don: int
    ma_ban: Optional[int] = None
    tong_tien: float = 0.0
    trang_thai: str = ""
    thoi_gian_tao: Optional[str] = None
    items: list[OrderDetailInput] = Field(default_factory=list)


class TableInput(BaseModel):
    ma_ban: int
    ten_ban: str
    trang_thai: str = ""


class CopilotRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1200)
    orders: list[OrderInput] = Field(default_factory=list)
    menu: list[DishItem] = Field(default_factory=list)
    tables: list[TableInput] = Field(default_factory=list)
    role: Literal["admin", "manager"] = "manager"


class KpiHighlight(BaseModel):
    label: str
    value: str
    trend: Optional[str] = None


class CopilotResponse(BaseModel):
    answer: str
    kpis: list[KpiHighlight] = Field(default_factory=list)
    action_items: list[str] = Field(default_factory=list)
    analytics_snapshot: dict[str, Any] = Field(default_factory=dict)
    telemetry: TelemetryInfo
