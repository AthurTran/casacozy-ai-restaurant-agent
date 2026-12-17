import { authService } from './authService';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export interface CopilotKpi {
  label: string;
  value: string;
  trend?: string | null;
}

export interface CopilotResult {
  answer: string;
  kpis: CopilotKpi[];
  action_items: string[];
  telemetry: {
    mode: string;
    model: string;
    latency_ms: number;
    cache_hit: boolean;
  };
}

export const aiCopilotService = {
  async analyze(question: string): Promise<CopilotResult> {
    const token = authService.getToken();
    const res = await fetch(`${API_BASE_URL}/ai/copilot/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ question }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.message || `Không thể kết nối AI Copilot (Mã lỗi ${res.status}).`);
    }

    return json.data as CopilotResult;
  },
};
