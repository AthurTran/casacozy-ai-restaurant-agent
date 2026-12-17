'use client';

import React from 'react';
import { Utensils, AlertCircle } from 'lucide-react';
import { useCart } from '@/hooks/useCart';

export function CartTableNote() {
  const { tableNote, setTableNote } = useCart();
  const currentLength = tableNote.length;
  const isMaxLength = currentLength >= 255;

  return (
    <div className="w-full bg-white rounded-2xl p-4 border border-[#EDE6DC] shadow-xs mb-3.5">
      {/* Header */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <Utensils className="w-4 h-4 text-[#8B2323]" />
          <h3 className="text-sm font-bold text-[#231F20]">
            Ghi chú cho cả bàn
          </h3>
        </div>
        <span
          className={`text-[11px] font-semibold ${
            isMaxLength ? 'text-[#DC2626]' : 'text-[#8A8175]'
          }`}
        >
          {currentLength}/255 ký tự
        </span>
      </div>

      {/* Textarea */}
      <textarea
        value={tableNote}
        onChange={(e) => setTableNote(e.target.value)}
        maxLength={255}
        rows={3}
        placeholder="Ví dụ: phục vụ món khai vị trước, mang thêm đá lạnh, chuẩn bị chén dĩa trẻ em..."
        className={`w-full bg-[#FAF7F2] border ${
          isMaxLength ? 'border-[#DC2626] focus:border-[#DC2626]' : 'border-[#EDE6DC] focus:border-[#8B2323]'
        } rounded-xl p-3 text-xs sm:text-sm text-[#231F20] placeholder:text-[#A89F91] outline-none transition-colors resize-none leading-relaxed`}
      />

      {isMaxLength && (
        <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-[#DC2626] font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Ghi chú đã đạt giới hạn tối đa 255 ký tự cho phép.</span>
        </div>
      )}
    </div>
  );
}
