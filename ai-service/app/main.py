"""FastAPI entrypoint for CasaCozy AI Microservice."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agents.copilot_agent import handle_copilot_analyze
from app.agents.waiter_agent import handle_upsell, handle_waiter_chat, waiter_cache
from app.core.config import get_settings
from app.core.schemas import (
    CopilotRequest,
    CopilotResponse,
    UpsellRequest,
    UpsellResponse,
    WaiterChatRequest,
    WaiterChatResponse,
)
from app.core.telemetry import telemetry_store


settings = get_settings()

app = FastAPI(
    title="CasaCozy AI Service",
    description="Hybrid RAG + Gemini Function Calling Waiter Agent & Business Copilot with Zero-Hallucination Guardrails.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "casacozy-ai-service",
        "gemini_configured": settings.has_gemini_key,
        "chat_model": settings.gemini_chat_model,
        "cache_entries": waiter_cache.size(),
    }


@app.get("/api/v1/metrics")
def get_metrics():
    return {
        "success": True,
        "data": telemetry_store.summary(),
    }


@app.post("/api/v1/waiter/chat", response_model=WaiterChatResponse)
def waiter_chat(payload: WaiterChatRequest):
    return handle_waiter_chat(payload)


@app.post("/api/v1/waiter/upsell", response_model=UpsellResponse)
def waiter_upsell(payload: UpsellRequest):
    return handle_upsell(payload)


@app.post("/api/v1/copilot/analyze", response_model=CopilotResponse)
def copilot_analyze(payload: CopilotRequest):
    return handle_copilot_analyze(payload)
