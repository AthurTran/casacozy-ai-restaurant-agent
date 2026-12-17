'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, Plus, Check } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { Dish } from '@/types/menu';
import { aiService, AiRecommendedDish } from '@/services/aiService';

interface AiUpsellStripProps {
  dishes?: Dish[];
}

export function AiUpsellStrip({ dishes = [] }: AiUpsellStripProps) {
  const { cartItems, addToCart } = useCart();
  const [items, setItems] = useState<AiRecommendedDish[]>([]);
  const [headline, setHeadline] = useState('AI gợi ý ăn kèm');
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});

  const cartSignature = cartItems
    .map((c) => `${c.dish.id}:${c.quantity}`)
    .sort()
    .join(',');

  useEffect(() => {
    if (cartItems.length === 0) {
      setItems([]);
      return;
    }

    let cancelled = false;
    aiService
      .waiterUpsell({
        cart: cartItems.map((c) => ({
          ma_mon: c.dish.id,
          ten_mon: c.dish.name,
          so_luong: c.quantity,
          gia: c.dish.price,
        })),
        max_items: 3,
      })
      .then((res) => {
        if (!cancelled) {
          setHeadline(res.headline || 'AI gợi ý ăn kèm');
          setItems(res.recommendations || []);
        }
      })
      .catch(() => {
        // Silent fail: upsell is a non-blocking enhancement
      });

    return () => {
      cancelled = true;
    };
  }, [cartSignature]);

  if (items.length === 0) return null;

  const handleAdd = (rec: AiRecommendedDish) => {
    const matched = dishes.find((d) => d.id === rec.ma_mon);
    const dishObj: Dish = matched || {
      id: rec.ma_mon,
      code: `MON-${rec.ma_mon}`,
      categoryId: 0,
      categoryName: rec.ten_nhom || 'Gợi ý',
      name: rec.ten_mon,
      description: rec.ly_do || '',
      price: rec.gia,
      formattedPrice: `${new Intl.NumberFormat('vi-VN').format(rec.gia)}đ`,
      image: rec.hinh_anh || null,
      status: 'Còn món',
      isAvailable: true,
    };
    addToCart(dishObj, [], '', 1, false);
    setAddedIds((prev) => ({ ...prev, [rec.ma_mon]: true }));
  };

  return (
    <div className="bg-[#FFF9F2] border border-[#F0DEC8] rounded-2xl p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#8B2323]">
        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
        <span>{headline}</span>
      </div>
      <div className="space-y-1.5">
        {items.map((rec) => {
          const isAdded = Boolean(addedIds[rec.ma_mon]);
          return (
            <div
              key={rec.ma_mon}
              className="flex items-center justify-between gap-2 bg-white rounded-xl px-2.5 py-2 border border-[#EFE4D6]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#231F20] truncate">
                  {rec.ten_mon}
                </p>
                <p className="text-[11px] text-[#7A6E62] truncate">
                  {rec.ly_do} •{' '}
                  <span className="font-semibold text-[#8B2323]">
                    {new Intl.NumberFormat('vi-VN').format(rec.gia)}đ
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAdd(rec)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  isAdded
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#8B2323] hover:bg-[#731C1C] text-white'
                }`}
              >
                {isAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                {isAdded ? 'Đã thêm' : 'Thêm'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
