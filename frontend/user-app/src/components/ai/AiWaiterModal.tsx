'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  X,
  Send,
  Loader2,
  Plus,
  ShoppingCart,
  ShieldCheck,
  Check,
  Zap,
} from 'lucide-react';
import { Dish } from '@/types/menu';
import { useCart } from '@/hooks/useCart';
import {
  aiService,
  AiRecommendedDish,
  AiTelemetry,
  AiChatHistoryItem,
} from '@/services/aiService';

interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommended_items?: AiRecommendedDish[];
  estimated_total?: number;
  follow_up_suggestions?: string[];
  telemetry?: AiTelemetry;
}

interface AiWaiterModalProps {
  isOpen: boolean;
  onClose: () => void;
  dishes: Dish[];
  tableName: string;
  onOpenCart: () => void;
}

const QUICK_PROMPTS = [
  'Nhóm 4 người, ngân sách 600k, không ăn cay',
  'Gợi ý món chay thanh đạm',
  'Món ngon dưới 120k cho 1 người',
  'Gợi ý combo khai vị + món chính + nước',
];

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}đ`;
}

export function AiWaiterModal({
  isOpen,
  onClose,
  dishes,
  tableName,
  onOpenCart,
}: AiWaiterModalProps) {
  const { cartItems, addToCart } = useCart();
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Xin chào! Mình là **Trợ lý Gọi Món AI** của CasaCozy Bistro. Bạn hãy cho mình biết số người, khẩu vị, dị ứng hoặc ngân sách — mình sẽ chọn món chuẩn giá và thêm vào giỏ giúp bạn ngay!',
      follow_up_suggestions: QUICK_PROMPTS.slice(0, 3),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, isOpen]);

  if (!isOpen) return null;

  const findDishById = (maMon: number): Dish | undefined =>
    dishes.find((d) => d.id === maMon);

  const handleAddSingle = (item: AiRecommendedDish, key: string) => {
    const matched = findDishById(item.ma_mon);
    const dishObj: Dish = matched || {
      id: item.ma_mon,
      code: `MON-${item.ma_mon}`,
      categoryId: 0,
      categoryName: item.ten_nhom || 'Thực đơn',
      name: item.ten_mon,
      description: item.ly_do || '',
      price: item.gia,
      formattedPrice: formatVnd(item.gia),
      image: item.hinh_anh || null,
      status: 'Còn món',
      isAvailable: true,
    };
    addToCart(dishObj, [], item.ghi_chu || '', item.so_luong || 1, false);
    setAddedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleAddAll = (items: AiRecommendedDish[], bubbleId: string) => {
    items.forEach((item) => {
      handleAddSingle(item, `${bubbleId}-${item.ma_mon}`);
    });
    setAddedKeys((prev) => ({ ...prev, [`${bubbleId}-all`]: true }));
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userBubble: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userBubble]);
    setInput('');
    setIsLoading(true);

    try {
      const history: AiChatHistoryItem[] = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-4)
        .map((m) => ({ role: m.role, content: m.content }));

      const cartPayload = cartItems.map((c) => ({
        ma_mon: c.dish.id,
        ten_mon: c.dish.name,
        so_luong: c.quantity,
        gia: c.dish.price,
      }));

      const result = await aiService.waiterChat({
        message: trimmed,
        cart: cartPayload,
        history,
        table_name: tableName,
      });

      const assistantBubble: ChatBubble = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: result.reply,
        recommended_items: result.recommended_items,
        estimated_total: result.estimated_total,
        follow_up_suggestions: result.follow_up_suggestions,
        telemetry: result.telemetry,
      };
      setMessages((prev) => [...prev, assistantBubble]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Trợ lý AI lúc này.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Xin lỗi, hiện tại mình chưa kết nối được dịch vụ AI (${msg}). Bạn vui lòng thử lại sau ít phút nhé!`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-center items-end sm:items-center">
      <div className="w-full max-w-[420px] h-[86dvh] sm:h-[82vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2D9CC] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#8B2323] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#FDE68A]" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">Trợ lý Gọi Món AI</h3>
              <p className="text-[11px] text-white/80 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#86EFAC]" />
                Đồng bộ giá & tồn kho thực tế
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer"
            aria-label="Đóng trợ lý AI"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-3"
        >
          {messages.map((bubble) => (
            <div
              key={bubble.id}
              className={`flex flex-col ${
                bubble.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-2xs ${
                  bubble.role === 'user'
                    ? 'bg-[#8B2323] text-white rounded-br-sm'
                    : 'bg-white text-[#231F20] border border-[#E8DFD1] rounded-bl-sm'
                }`}
              >
                {bubble.content.replace(/\*\*/g, '')}
              </div>

              {/* Verified Recommended Dishes */}
              {bubble.recommended_items && bubble.recommended_items.length > 0 && (
                <div className="w-full max-w-[95%] mt-2 bg-white border border-[#E8DFD1] rounded-2xl p-3 shadow-xs space-y-2">
                  <div className="flex items-center justify-between border-b border-[#F2ECE1] pb-2">
                    <span className="text-[11px] font-bold text-[#8B2323] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Gợi ý đã xác thực giá ({bubble.recommended_items.length} món)
                    </span>
                    <span className="text-[11px] font-bold text-[#231F20]">
                      Tổng: {formatVnd(bubble.estimated_total || 0)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {bubble.recommended_items.map((item) => {
                      const key = `${bubble.id}-${item.ma_mon}`;
                      const isAdded = Boolean(addedKeys[key]);
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 bg-[#FAF7F2] rounded-xl px-2.5 py-2 border border-[#EFE7DB]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#231F20] truncate">
                              {item.ten_mon}{' '}
                              {item.so_luong > 1 && (
                                <span className="text-[#8B2323]">x{item.so_luong}</span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#7A6E62] line-clamp-1">
                              {item.ly_do || item.ten_nhom || 'Phù hợp yêu cầu'}
                            </p>
                            <p className="text-[11px] font-semibold text-[#8B2323] mt-0.5">
                              {formatVnd(item.gia * (item.so_luong || 1))}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddSingle(item, key)}
                            className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                              isAdded
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#8B2323] hover:bg-[#731C1C] text-white'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3 h-3" />
                                Đã thêm
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                Thêm
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAddAll(bubble.recommended_items!, bubble.id)}
                      className="flex-1 py-2 rounded-xl bg-[#8B2323] hover:bg-[#731C1C] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      {addedKeys[`${bubble.id}-all`]
                        ? 'Đã thêm combo vào giỏ'
                        : 'Thêm tất cả vào giỏ'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCart();
                      }}
                      className="px-3 py-2 rounded-xl bg-[#F3ECE1] hover:bg-[#E7DCCB] text-[#231F20] text-xs font-bold transition cursor-pointer"
                    >
                      Xem giỏ
                    </button>
                  </div>
                </div>
              )}

              {/* Telemetry micro-badge */}
              {bubble.telemetry && (
                <div className="mt-1 flex items-center gap-2 text-[10px] text-[#8D8175] px-1">
                  <span className="inline-flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5 text-amber-600" />
                    {Math.round(bubble.telemetry.latency_ms)}ms
                  </span>
                  <span>•</span>
                  <span>
                    {bubble.telemetry.cache_hit
                      ? 'Cache Hit'
                      : bubble.telemetry.mode === 'gemini'
                        ? bubble.telemetry.model
                        : bubble.telemetry.mode === 'guardrail_blocked'
                          ? 'Guardrail Protected'
                          : 'Hybrid RAG'}
                  </span>
                </div>
              )}

              {/* Quick follow-up chips */}
              {bubble.follow_up_suggestions &&
                bubble.follow_up_suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 max-w-[95%]">
                    {bubble.follow_up_suggestions.map((sug, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={isLoading}
                        onClick={() => sendMessage(sug)}
                        className="text-[11px] bg-[#F5EFE6] hover:bg-[#EBE1D2] text-[#5B4E42] border border-[#E2D9CC] rounded-full px-2.5 py-1 transition cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-[#7A6E62] bg-white border border-[#E8DFD1] rounded-2xl px-3.5 py-2.5 w-fit">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B2323]" />
              <span>AI đang tra cứu thực đơn & kiểm tra giá...</span>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 bg-white border-t border-[#E8DFD1] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="VD: Nhóm 4 người, 500k, không cay..."
            className="flex-1 bg-[#FAF7F2] border border-[#E2D9CC] rounded-xl px-3 py-2.5 text-xs text-[#231F20] placeholder:text-[#9A8F83] focus:outline-none focus:border-[#8B2323]"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="w-10 h-10 rounded-xl bg-[#8B2323] hover:bg-[#731C1C] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            aria-label="Gửi tin nhắn"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
