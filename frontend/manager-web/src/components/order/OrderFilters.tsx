'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  SlidersHorizontal,
  RefreshCw,
  ListOrdered,
  Armchair,
  X,
  RotateCcw,
  ChevronDown,
  Calendar,
  DollarSign,
  ArrowUpDown,
} from 'lucide-react';
import { OrderFiltersState } from '@/types/order';

interface OrderFiltersProps {
  filters: OrderFiltersState;
  tabCounts: {
    ALL: number;
    PENDING: number;
    COOKING: number;
    COMPLETED: number;
    CANCELLED: number;
  };
  availableTables?: Array<{ id: number; name: string }>;
  activeFilterCount?: number;
  onFilterChange: (newFilters: Partial<OrderFiltersState>) => void;
  onResetFilters?: () => void;
  onRefresh?: () => void;
  viewMode?: 'ROUNDS' | 'BY_TABLE';
  onViewModeChange?: (mode: 'ROUNDS' | 'BY_TABLE') => void;
}

export function OrderFilters({
  filters,
  tabCounts,
  availableTables = [],
  activeFilterCount = 0,
  onFilterChange,
  onResetFilters,
  onRefresh,
  viewMode = 'ROUNDS',
  onViewModeChange,
}: OrderFiltersProps) {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Đóng Popover khi click ra ngoài
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    }
    if (isFilterOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFilterOpen]);

  const tabs = [
    { key: 'ALL', label: 'Tất cả', count: tabCounts.ALL },
    { key: 'PENDING', label: 'Chờ xác nhận', count: tabCounts.PENDING },
    { key: 'COOKING', label: 'Đang chuẩn bị', count: tabCounts.COOKING },
    { key: 'COMPLETED', label: 'Đã phục vụ', count: tabCounts.COMPLETED },
    { key: 'CANCELLED', label: 'Đã hủy', count: tabCounts.CANCELLED },
  ] as const;

  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      {/* 1. Thanh Tabs Trạng thái bên trái (hoặc Tiêu đề khi ở chế độ Theo bàn ăn) */}
      {viewMode === 'BY_TABLE' ? (
        <div className="flex items-center gap-2.5 py-1">
          <div className="w-8 h-8 rounded-xl bg-[#FAF7F2] border border-[#EAE3D6] flex items-center justify-center text-[#8E2813] shrink-0">
            <Armchair className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#26201E]">Sơ đồ đơn gom theo bàn ăn</div>
            <div className="text-[11px] text-[#8A8175]">Tổng hợp tất cả các đợt gọi món theo từng bàn</div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {tabs.map((tab) => {
            const isActive = filters.statusTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onFilterChange({ statusTab: tab.key as OrderFiltersState['statusTab'] })}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#26201E] text-white shadow-xs'
                    : 'bg-white border border-[#EAE3D6] text-[#69635A] hover:bg-[#FAF7F2]'
                }`}
              >
                <span>{tab.label} ({tab.count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Ô tìm kiếm & Cụm Icon Chuyển đổi chế độ xem & Nút bộ lọc bên phải */}
      <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap relative">
        <div className="relative flex-1 sm:w-64">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A89E92]" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
            placeholder="Tìm mã đơn, số bàn, nhân viên..."
            className="w-full pl-9 pr-3.5 py-2 bg-white border border-[#EAE3D6] rounded-xl text-xs text-[#26201E] placeholder-[#A89E92] focus:outline-none focus:border-[#8E2813] transition-colors shadow-2xs"
          />
        </div>

        {/* Cụm Icon Toggle: Dạng danh sách vs Theo bàn ăn */}
        {onViewModeChange && (
          <div className="flex items-center p-1 bg-white border border-[#EAE3D6] rounded-xl shadow-2xs gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onViewModeChange('ROUNDS')}
              title="Xem dạng danh sách đợt gọi"
              aria-label="Xem dạng danh sách đợt gọi"
              className={`p-2 rounded-lg transition-all cursor-pointer ${
                viewMode === 'ROUNDS'
                  ? 'bg-[#8E2813] text-white shadow-xs'
                  : 'text-[#8A8175] hover:text-[#26201E] hover:bg-[#FAF7F2]'
              }`}
            >
              <ListOrdered className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('BY_TABLE')}
              title="Xem gom theo bàn ăn"
              aria-label="Xem gom theo bàn ăn"
              className={`p-2 rounded-lg transition-all cursor-pointer ${
                viewMode === 'BY_TABLE'
                  ? 'bg-[#8E2813] text-white shadow-xs'
                  : 'text-[#8A8175] hover:text-[#26201E] hover:bg-[#FAF7F2]'
              }`}
            >
              <Armchair className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3. Nút Bộ lọc Popover */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setIsFilterOpen((prev) => !prev)}
            title="Mở bộ lọc nâng cao"
            className={`flex items-center gap-1.5 px-3.5 py-2 border text-xs font-bold rounded-xl transition-all shadow-2xs shrink-0 cursor-pointer ${
              isFilterOpen || activeFilterCount > 0
                ? 'bg-[#FDF2EC] border-[#8E2813] text-[#8E2813]'
                : 'bg-white border-[#EAE3D6] hover:bg-[#FAF7F2] text-[#3C342F]'
            }`}
          >
            <SlidersHorizontal className={`w-3.5 h-3.5 ${activeFilterCount > 0 ? 'text-[#8E2813]' : 'text-[#8A8175]'}`} />
            <span>Bộ lọc</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#8E2813] text-white text-[10px] font-black flex items-center justify-center shrink-0">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Popover Menu Dropdown */}
          {isFilterOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 sm:w-88 bg-white rounded-2xl border border-[#EAE3D6] shadow-xl p-4.5 z-50 animate-in fade-in zoom-in-95 duration-150 flex flex-col gap-4 text-xs">
              {/* Header của Popover */}
              <div className="flex items-center justify-between pb-3 border-b border-[#F0EAE1]">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#8E2813]" />
                  <span className="font-bold text-[#26201E] text-sm">Bộ lọc nâng cao</span>
                  {activeFilterCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FDF2EC] text-[#8E2813] text-[10px] font-bold border border-[#F6D8C8]">
                      {activeFilterCount} đang áp dụng
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="p-1 text-[#8A8175] hover:text-[#26201E] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Nhóm 1: Vị trí bàn ăn */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-[#8A8175] uppercase flex items-center gap-1.5">
                  <Armchair className="w-3.5 h-3.5 text-[#8E2813]" />
                  <span>Vị trí bàn ăn</span>
                </label>
                <div className="relative">
                  <select
                    value={filters.tableFilter}
                    onChange={(e) =>
                      onFilterChange({
                        tableFilter: e.target.value === 'ALL' ? 'ALL' : Number(e.target.value),
                      })
                    }
                    className="w-full appearance-none px-3 py-2 bg-[#FAF7F2] border border-[#EAE3D6] rounded-xl text-xs font-semibold text-[#26201E] focus:outline-none focus:border-[#8E2813] focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="ALL">Tất cả bàn</option>
                    {availableTables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8A8175] pointer-events-none" />
                </div>
              </div>

              {/* Nhóm 2: Thời gian tạo đơn */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-[#8A8175] uppercase flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#8E2813]" />
                  <span>Thời gian tạo đơn</span>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { key: 'ALL', label: 'Tất cả' },
                    { key: 'TODAY', label: 'Hôm nay' },
                    { key: 'YESTERDAY', label: 'Hôm qua' },
                    { key: 'LAST_7_DAYS', label: '7 ngày qua' },
                  ].map((item) => {
                    const isSelected = (filters.timeFilter || 'ALL') === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          onFilterChange({
                            timeFilter: item.key as OrderFiltersState['timeFilter'],
                          })
                        }
                        className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-all text-center cursor-pointer ${
                          isSelected
                            ? 'bg-[#8E2813] border-[#8E2813] text-white shadow-2xs font-bold'
                            : 'bg-[#FAF7F2] border-[#EAE3D6] text-[#69635A] hover:bg-[#F3EDE2]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nhóm 3: Mức giá đơn hàng */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-[#8A8175] uppercase flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-[#8E2813]" />
                  <span>Khoảng giá trị đơn</span>
                </label>
                <div className="relative">
                  <select
                    value={filters.priceRange || 'ALL'}
                    onChange={(e) =>
                      onFilterChange({
                        priceRange: e.target.value as OrderFiltersState['priceRange'],
                      })
                    }
                    className="w-full appearance-none px-3 py-2 bg-[#FAF7F2] border border-[#EAE3D6] rounded-xl text-xs font-semibold text-[#26201E] focus:outline-none focus:border-[#8E2813] focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="ALL">Tất cả mức giá</option>
                    <option value="UNDER_200K">Dưới 200.000 VNĐ</option>
                    <option value="200K_500K">200.000đ - 500.000 VNĐ</option>
                    <option value="500K_1M">500.000đ - 1.000.000 VNĐ</option>
                    <option value="OVER_1M">Trên 1.000.000 VNĐ</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8A8175] pointer-events-none" />
                </div>
              </div>

              {/* Nhóm 4: Sắp xếp hiển thị */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-[#8A8175] uppercase flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#8E2813]" />
                  <span>Sắp xếp hiển thị</span>
                </label>
                <div className="relative">
                  <select
                    value={filters.sortBy || 'NEWEST'}
                    onChange={(e) =>
                      onFilterChange({
                        sortBy: e.target.value as OrderFiltersState['sortBy'],
                      })
                    }
                    className="w-full appearance-none px-3 py-2 bg-[#FAF7F2] border border-[#EAE3D6] rounded-xl text-xs font-semibold text-[#26201E] focus:outline-none focus:border-[#8E2813] focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="NEWEST">Thời gian: Mới nhất trước</option>
                    <option value="OLDEST">Thời gian: Cũ nhất trước</option>
                    <option value="PRICE_DESC">Tổng tiền: Cao đến thấp</option>
                    <option value="PRICE_ASC">Tổng tiền: Thấp đến cao</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8A8175] pointer-events-none" />
                </div>
              </div>

              {/* Footer của Popover */}
              <div className="flex items-center justify-between pt-3 border-t border-[#F0EAE1] mt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onResetFilters) onResetFilters();
                  }}
                  disabled={activeFilterCount === 0}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    activeFilterCount > 0
                      ? 'text-[#8E2813] hover:underline'
                      : 'text-[#B5ABA1] cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Thiết lập lại</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="px-4 py-2 bg-[#26201E] hover:bg-[#3C342F] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer active:scale-98"
                >
                  Hoàn tất
                </button>
              </div>
            </div>
          )}
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title="Tải lại danh sách"
            className="p-2 bg-white border border-[#EAE3D6] hover:bg-[#FAF7F2] text-[#8A8175] hover:text-[#26201E] rounded-xl transition-colors shadow-2xs shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
