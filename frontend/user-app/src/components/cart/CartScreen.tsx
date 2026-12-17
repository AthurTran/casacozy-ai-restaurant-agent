'use client';

import React from 'react';
import { ArrowRight, ShoppingBag, Utensils, AlertTriangle, AlertCircle, X } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { CartHeader } from './CartHeader';
import { CartItemList } from './CartItemList';
import { CartTableNote } from './CartTableNote';
import { CartBillSummary } from './CartBillSummary';
import { AiUpsellStrip } from './AiUpsellStrip';
import { Dish } from '@/types/menu';

interface CartScreenProps {
  dishes?: Dish[];
  onBackToMenu: () => void;
  onProceedToConfirm: () => void;
}

export function CartScreen({
  dishes = [],
  onBackToMenu,
  onProceedToConfirm,
}: CartScreenProps) {
  const {
    cartItems,
    distinctItemsCount,
    priceAlerts,
    dismissPriceAlert,
    hasUnavailableItems,
    unavailableDishNames,
  } = useCart();

  return (
    <div className="w-full px-4 py-2.5 flex flex-col gap-3">
      {/* Tiêu đề giỏ hàng nằm trong nội dung ở giữa */}
      <CartHeader onClose={onBackToMenu} />

      {distinctItemsCount === 0 ? (
        /* Empty Cart State */
        <div className="flex flex-col items-center justify-center py-16 text-center px-4">
          <div className="w-16 h-16 rounded-3xl bg-[#F5EFE6] flex items-center justify-center text-[#8B2323] mb-4 shadow-inner">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-[#231F20]">
            Giỏ hàng của bạn đang trống
          </h3>
          <p className="text-xs text-[#7A6E62] mt-1.5 max-w-[260px] leading-relaxed">
            Hãy khám phá thực đơn phong phú của Casa Cozy Bistro và chọn những món ăn hấp dẫn nhé!
          </p>
          <button
            type="button"
            onClick={onBackToMenu}
            className="mt-6 px-5 py-2.5 rounded-xl bg-[#8B2323] hover:bg-[#781E1E] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
          >
            <Utensils className="w-4 h-4" />
            <span>Khám phá thực đơn ngay</span>
          </button>
        </div>
      ) : (
        <>
          {/* Banner màu vàng: Cảnh báo giá món ăn vừa được tự động cập nhật theo thực đơn mới nhất */}
          {priceAlerts.length > 0 && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-3.5 shadow-2xs relative flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-[#92400E] leading-relaxed">
                <p className="font-bold mb-0.5">Thông báo cập nhật giá mới:</p>
                <ul className="space-y-0.5">
                  {priceAlerts.map((alert, idx) => (
                    <li key={idx}>
                      • Món <span className="font-bold">{alert.dishName}</span> đã được cập nhật giá từ{' '}
                      <span className="line-through text-[#B45309]">
                        {new Intl.NumberFormat('vi-VN').format(alert.oldPrice)}đ
                      </span>{' '}
                      thành{' '}
                      <span className="font-bold text-[#8B2323]">
                        {new Intl.NumberFormat('vi-VN').format(alert.newPrice)}đ
                      </span>{' '}
                      theo thực đơn mới nhất của quán.
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={dismissPriceAlert}
                className="p-1 text-[#D97706] hover:text-[#92400E] rounded-lg cursor-pointer"
                title="Đóng thông báo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Banner màu đỏ: Cảnh báo có món tạm hết hàng hoặc ngưng phục vụ */}
          {hasUnavailableItems && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-3.5 shadow-2xs flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-[#991B1B] leading-relaxed">
                <p className="font-bold mb-0.5">Có món hiện tạm hết hàng:</p>
                <p>
                  Món <span className="font-bold">{unavailableDishNames.join(', ') || 'trong giỏ'}</span> hiện tại không còn phục vụ. Vui lòng xóa món ra khỏi giỏ hàng trước khi đặt món.
                </p>
              </div>
            </div>
          )}

          {/* Card 1: Món đã chọn */}
          <CartItemList items={cartItems} />

          {/* AI Smart Upsell */}
          <AiUpsellStrip dishes={dishes} />

          {/* Card 2: Ghi chú cho cả bàn */}
          <CartTableNote />

          {/* Card 3: Chi tiết tạm tính */}
          <CartBillSummary />

          {/* Nút đặt món: Chuyển sang Màn hình xác nhận đặt món */}
          <div className="pt-1 pb-4">
            <button
              type="button"
              disabled={hasUnavailableItems}
              onClick={onProceedToConfirm}
              className={`w-full font-bold text-sm sm:text-base py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 transition-all ${
                hasUnavailableItems
                  ? 'bg-gray-400 text-white cursor-not-allowed opacity-60 shadow-none'
                  : 'bg-[#8B2323] hover:bg-[#781E1E] active:scale-[0.99] text-white shadow-[0_4px_16px_rgba(139,35,35,0.25)] cursor-pointer'
              }`}
              title={
                hasUnavailableItems
                  ? 'Vui lòng gỡ bỏ món tạm hết hàng trước khi đặt món'
                  : 'Tiến hành đặt món'
              }
            >
              <span>{hasUnavailableItems ? 'Có món tạm hết hàng' : 'Đặt món'}</span>
              <ArrowRight className="w-5 h-5 stroke-[2.2]" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
