import { API_BASE_URL } from '@/lib/utils';

export interface AiRecommendedDish {
  ma_mon: number;
  ten_mon: string;
  gia: number;
  so_luong: number;
  ly_do: string;
  ghi_chu?: string;
  hinh_anh?: string | null;
  ten_nhom?: string | null;
}

export interface AiTelemetry {
  mode: 'gemini' | 'fallback' | 'guardrail_blocked';
  model: string;
  latency_ms: number;
  cache_hit: boolean;
  tool_calls: string[];
  guardrail_flags: string[];
  prompt_tokens: number;
  completion_tokens: number;
  estimated_cost_usd: number;
}

export interface WaiterChatResult {
  reply: string;
  recommended_items: AiRecommendedDish[];
  estimated_total: number;
  follow_up_suggestions: string[];
  telemetry: AiTelemetry;
}

export interface UpsellResult {
  headline: string;
  recommendations: AiRecommendedDish[];
  telemetry: AiTelemetry;
}

export interface AiChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export const aiService = {
  async waiterChat(payload: {
    message: string;
    cart: Array<{ ma_mon: number; ten_mon?: string; so_luong: number; gia?: number }>;
    history: AiChatHistoryItem[];
    table_name?: string;
  }): Promise<WaiterChatResult> {
    const res = await fetch(`${API_BASE_URL}/ai/waiter/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.message || `Không thể kết nối Trợ lý AI (Mã lỗi ${res.status}).`);
    }

    return json.data as WaiterChatResult;
  },

  async waiterUpsell(payload: {
    cart: Array<{ ma_mon: number; ten_mon?: string; so_luong: number; gia?: number }>;
    max_items?: number;
  }): Promise<UpsellResult> {
    const res = await fetch(`${API_BASE_URL}/ai/waiter/upsell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.message || 'Không thể tải gợi ý ăn kèm.');
    }

    return json.data as UpsellResult;
  },
};
