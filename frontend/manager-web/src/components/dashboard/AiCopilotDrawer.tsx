'use client';

import React, { useState } from 'react';
import { aiCopilotService, CopilotResult } from '@/services/aiService';

const SUGGESTED_QUESTIONS = [
  'Tóm tắt tình hình doanh thu và món bán chạy nhất',
  'Khung giờ cao điểm nào cần tăng nhân sự bếp?',
  'Món nào bán chậm cần đẩy combo hoặc khuyến mãi?',
  'Kiểm tra món đang hết hàng và tỷ lệ hủy đơn',
];

export function AiCopilotDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CopilotResult | null>(null);

  const runAnalysis = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setQuestion(trimmed);
    setLoading(true);
    setError(null);
    try {
      const data = await aiCopilotService.analyze(trimmed);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối AI Copilot.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed right-6 bottom-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#8E2813] hover:bg-[#75200F] text-white text-sm font-bold shadow-lg transition cursor-pointer"
      >
        <span aria-hidden="true">✨</span>
        <span>AI Business Copilot</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex justify-end">
          <div className="w-full max-w-md h-full bg-[#FAF7F2] shadow-2xl border-l border-[#E5DDD0] flex flex-col">
            {/* Header */}
            <div className="px-5 py-4 bg-[#8E2813] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">AI Business Copilot</h3>
                <p className="text-xs text-white/80">
                  Phân tích số liệu vận hành thực tế từ Supabase
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold flex items-center justify-center cursor-pointer"
                aria-label="Đóng AI Copilot"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <p className="text-xs font-bold text-[#6E6257] uppercase tracking-wide mb-2">
                  Câu hỏi gợi ý
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_QUESTIONS.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={loading}
                      onClick={() => runAnalysis(q)}
                      className="text-left text-xs bg-white hover:bg-[#F3ECE1] text-[#2C241E] border border-[#E2D8C8] rounded-xl px-3 py-2 transition cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {loading && (
                <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 text-xs text-[#6E6257]">
                  Đang tổng hợp đơn hàng, thực đơn & phân tích dữ liệu...
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-700">
                  {error}
                </div>
              )}

              {result && !loading && (
                <div className="space-y-4">
                  {/* KPIs */}
                  {result.kpis.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5">
                      {result.kpis.map((kpi, idx) => (
                        <div
                          key={idx}
                          className="bg-white border border-[#E5DDD0] rounded-xl p-3"
                        >
                          <p className="text-[11px] text-[#7A6E62]">{kpi.label}</p>
                          <p className="text-sm font-bold text-[#8E2813] mt-0.5">
                            {kpi.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Executive Answer */}
                  <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
                    <p className="text-xs font-bold text-[#2C241E] mb-1.5">
                      Phân tích từ AI Copilot
                    </p>
                    <p className="text-xs text-[#3F352E] leading-relaxed whitespace-pre-line">
                      {result.answer.replace(/\*\*/g, '')}
                    </p>
                  </div>

                  {/* Action Items */}
                  {result.action_items.length > 0 && (
                    <div className="bg-[#FFF9F2] border border-[#F0DEC8] rounded-2xl p-4">
                      <p className="text-xs font-bold text-[#8E2813] mb-2">
                        Đề xuất hành động ngay
                      </p>
                      <ul className="space-y-1.5 text-xs text-[#3F352E]">
                        {result.action_items.map((act, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-[#8E2813] font-bold">•</span>
                            <span>{act}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Telemetry */}
                  <p className="text-[11px] text-[#8D8175] text-right">
                    {result.telemetry.model} • {Math.round(result.telemetry.latency_ms)}ms
                  </p>
                </div>
              )}
            </div>

            {/* Footer Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAnalysis(question);
              }}
              className="p-4 bg-white border-t border-[#E5DDD0] flex items-center gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Hỏi về doanh thu, món bán chậm, giờ cao điểm..."
                className="flex-1 bg-[#FAF7F2] border border-[#E2D8C8] rounded-xl px-3 py-2.5 text-xs text-[#2C241E] focus:outline-none focus:border-[#8E2813]"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#8E2813] hover:bg-[#75200F] disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
              >
                Phân tích
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
