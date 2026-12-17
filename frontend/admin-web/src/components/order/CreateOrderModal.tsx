'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Plus, Trash2, AlertCircle, Search, ChevronDown, Check, Loader2, UtensilsCrossed } from 'lucide-react';
import { CreateOrderInput } from '@/types/order';
import { dishService } from '@/services/dishService';
import { tableService } from '@/services/tableService';
import { DishItem } from '@/types/dish';
import { TableItem } from '@/types/table';

interface CreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateOrderInput) => Promise<{ success: boolean; message?: string }>;
}

interface OrderItemRow {
  rowId: string;
  dishId: number;
  quantity: number;
  note: string;
}

function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Component ô tìm kiếm và chọn món ăn (Searchable Combobox)
 */
function DishSearchCombobox({
  dishes,
  selectedDishId,
  onSelect,
  placeholder = 'Tìm món theo tên hoặc mã món (#MA-...)...',
}: {
  dishes: DishItem[];
  selectedDishId: number;
  onSelect: (dish: DishItem) => void;
  placeholder?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedDish = useMemo(
    () => dishes.find((d) => Number(d.id) === selectedDishId),
    [dishes, selectedDishId]
  );

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lọc món theo từ khóa tìm kiếm
  const filteredDishes = useMemo(() => {
    if (!searchTerm.trim()) {
      return dishes;
    }
    const cleanQuery = removeVietnameseTones(searchTerm.trim());
    return dishes.filter((dish) => {
      const cleanName = removeVietnameseTones(dish.name || '');
      const cleanCode = removeVietnameseTones(dish.code || '');
      const cleanCategory = removeVietnameseTones(dish.categoryName || '');
      return (
        cleanName.includes(cleanQuery) ||
        cleanCode.includes(cleanQuery) ||
        cleanCategory.includes(cleanQuery)
      );
    });
  }, [dishes, searchTerm]);

  const handleOpenDropdown = () => {
    setIsOpen(true);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleSelectDish = (dish: DishItem) => {
    if (dish.status === 'OUT_OF_STOCK') return; // Không chọn món đã hết
    onSelect(dish);
    setIsOpen(false);
    setSearchTerm('');
  };

  const formatPrice = (price: number) => {
    return `${new Intl.NumberFormat('vi-VN').format(price)} VNĐ`;
  };

  return (
    <div className="relative flex-1" ref={wrapperRef}>
      {/* Ô hiển thị món đã chọn hoặc nút bấm mở tìm kiếm */}
      {!isOpen ? (
        <div
          onClick={handleOpenDropdown}
          className={`w-full px-3 py-2 bg-white border ${
            selectedDish ? 'border-[#EAE3D6]' : 'border-amber-300 bg-amber-50/30'
          } hover:border-[#8E2813] rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-all shadow-2xs`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Search className="w-3.5 h-3.5 text-[#8A8175] shrink-0" />
            {selectedDish ? (
              <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
                <span className="font-semibold text-xs text-[#26201E] truncate">
                  {selectedDish.name}
                </span>
                <span className="text-xs font-bold text-[#8E2813] shrink-0">
                  {formatPrice(selectedDish.price)}
                </span>
              </div>
            ) : (
              <span className="text-xs text-[#A89E92] italic truncate">{placeholder}</span>
            )}
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#8A8175] shrink-0" />
        </div>
      ) : (
        /* Ô input khi đang mở dropdown tìm kiếm */
        <div className="w-full relative">
          <div className="flex items-center px-3 py-1.5 bg-white border-2 border-[#8E2813] rounded-xl shadow-md">
            <Search className="w-3.5 h-3.5 text-[#8E2813] shrink-0 mr-2" />
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Gõ tên món (vd: lẩu, bò...) hoặc mã món (#MA-..)"
              className="w-full bg-transparent text-xs text-[#26201E] placeholder:text-[#A89E92] focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="p-1 text-[#8A8175] hover:text-[#26201E] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Menu dropdown danh sách món */}
          <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#EAE3D6] rounded-xl shadow-xl z-50 max-h-56 overflow-y-auto divide-y divide-[#F0EAE1] animate-in fade-in duration-100">
            {filteredDishes.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#8A8175]">
                <UtensilsCrossed className="w-6 h-6 mx-auto mb-1 text-[#C4BDB3]" />
                Không tìm thấy món ăn nào phù hợp với &quot;{searchTerm}&quot;
              </div>
            ) : (
              filteredDishes.map((dish) => {
                const isSelected = Number(dish.id) === selectedDishId;
                const isOutOfStock = dish.status === 'OUT_OF_STOCK';

                return (
                  <div
                    key={dish.id}
                    onClick={() => handleSelectDish(dish)}
                    className={`p-2.5 flex items-center justify-between gap-3 text-xs transition-colors ${
                      isOutOfStock
                        ? 'opacity-50 bg-[#F9F7F5] cursor-not-allowed'
                        : isSelected
                        ? 'bg-[#FAF3F0] hover:bg-[#F5EAE5] cursor-pointer'
                        : 'hover:bg-[#FAF7F2] cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-[#26201E]">{dish.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#EFE9DF] text-[#6E6359] font-medium">
                          {dish.code}
                        </span>
                        {dish.categoryName && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#FAF0E4] text-[#A85827] font-medium">
                            {dish.categoryName}
                          </span>
                        )}
                        {isOutOfStock && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 font-bold">
                            Tạm hết món
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-[#8E2813]">{formatPrice(dish.price)}</span>
                      {isSelected && <Check className="w-4 h-4 text-[#8E2813]" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CreateOrderContent({
  onClose,
  onSubmit,
}: Omit<CreateOrderModalProps, 'isOpen'>) {
  const [tableId, setTableId] = useState<number>(1);
  const [note, setNote] = useState('');
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [tables, setTables] = useState<TableItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Tải danh sách món ăn và danh sách bàn thực tế từ backend khi mở modal
  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      setIsLoadingData(true);
      try {
        const [fetchedDishes, fetchedTables] = await Promise.all([
          dishService.getDishList().catch((err) => {
            console.error('Lỗi khi tải danh sách món ăn:', err);
            return [] as DishItem[];
          }),
          tableService.getTables().catch((err) => {
            console.error('Lỗi khi tải danh sách bàn ăn:', err);
            return [] as TableItem[];
          }),
        ]);

        if (!isMounted) return;

        setDishes(fetchedDishes);
        setTables(fetchedTables);

        // Khởi tạo bàn mặc định
        if (fetchedTables.length > 0) {
          setTableId(Number(fetchedTables[0].id));
        }

        // Khởi tạo dòng món đầu tiên từ danh sách món có sẵn
        const availableDishes = fetchedDishes.filter((d) => d.status !== 'OUT_OF_STOCK');
        const firstDish = availableDishes[0] || fetchedDishes[0];

        if (firstDish) {
          setItems([
            {
              rowId: 'item-1',
              dishId: Number(firstDish.id),
              quantity: 1,
              note: '',
            },
          ]);
        } else {
          setItems([
            {
              rowId: 'item-1',
              dishId: 0,
              quantity: 1,
              note: '',
            },
          ]);
        }
      } finally {
        if (isMounted) {
          setIsLoadingData(false);
        }
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleAddItem = () => {
    const availableDishes = dishes.filter((d) => d.status !== 'OUT_OF_STOCK');
    const defaultDish = availableDishes[0] || dishes[0];
    const newDishId = defaultDish ? Number(defaultDish.id) : 0;

    setItems((prev) => [
      ...prev,
      {
        rowId: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        dishId: newDishId,
        quantity: 1,
        note: '',
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDishChange = (index: number, dish: DishItem) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, dishId: Number(dish.id) } : item))
    );
  };

  const handleQuantityChange = (index: number, qty: number) => {
    const safeQty = Math.max(1, Math.min(99, qty || 1));
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, quantity: safeQty } : item))
    );
  };

  // Tính tổng tiền tạm tính
  const totalPrice = useMemo(() => {
    return items.reduce((sum, item) => {
      const dish = dishes.find((d) => Number(d.id) === item.dishId);
      const price = dish ? dish.price : 0;
      return sum + price * item.quantity;
    }, 0);
  }, [items, dishes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (items.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất 1 món ăn cho đơn hàng.');
      return;
    }

    const invalidItem = items.find((i) => !i.dishId || i.dishId <= 0);
    if (invalidItem) {
      setErrorMessage('Vui lòng tìm và chọn món ăn hợp lệ cho tất cả các dòng.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await onSubmit({
        tableId: Number(tableId),
        note: note.trim() || undefined,
        items: items.map((i) => ({
          dishId: Number(i.dishId),
          quantity: Number(i.quantity),
          note: i.note.trim() || undefined,
        })),
      });

      if (!res.success) {
        setErrorMessage(res.message || 'Tạo đơn hàng thất bại.');
      } else {
        onClose();
      }
    } catch {
      setErrorMessage('Đã xảy ra lỗi khi tạo đơn hàng.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Danh sách bàn hiển thị
  const displayTables = useMemo(() => {
    if (tables.length > 0) {
      return tables.map((t) => ({
        id: Number(t.id),
        name: t.name || `Bàn ${t.id}`,
      }));
    }
    return Array.from({ length: 15 }, (_, i) => ({
      id: i + 1,
      name: `Bàn ${String(i + 1).padStart(2, '0')}`,
    }));
  }, [tables]);

  return (
    <div
      className="bg-white rounded-2xl border border-[#EAE3D6] shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-[#F0EAE1] flex items-center justify-between bg-[#FAF7F2]">
        <div>
          <h2 className="text-base font-bold text-[#26201E]">Tạo Đơn Hàng Tại Bàn</h2>
          <p className="text-xs text-[#8A8175] mt-0.5">
            Chọn số bàn và tìm kiếm các món ăn trong thực đơn thực tế của quán.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-[#8A8175] hover:text-[#26201E] hover:bg-[#EFE9DF] rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body Form */}
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
        {errorMessage && (
          <div className="p-3 bg-[#FDF2F0] border border-[#F8D7DA] rounded-xl flex items-start gap-2 text-xs text-[#C23924]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isLoadingData ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#8A8175]">
            <Loader2 className="w-6 h-6 animate-spin text-[#8E2813]" />
            <span>Đang tải thực đơn và danh sách bàn ăn...</span>
          </div>
        ) : (
          <>
            {/* Chọn bàn */}
            <div>
              <label className="block text-xs font-bold text-[#3C342F] mb-1.5">
                Chọn Bàn Phục Vụ <span className="text-[#C23924]">*</span>
              </label>
              <select
                value={tableId}
                onChange={(e) => setTableId(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#EAE3D6] rounded-xl text-xs font-semibold text-[#26201E] focus:outline-none focus:border-[#8E2813] cursor-pointer"
              >
                {displayTables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Danh sách món gọi */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-[#3C342F] uppercase tracking-wider">
                  Danh Sách Món Ăn ({items.length}) <span className="text-[#C23924]">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="text-xs font-bold text-[#8E2813] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm món
                </button>
              </div>

              <div className="space-y-2.5">
                {items.map((item, idx) => (
                  <div
                    key={item.rowId || idx}
                    className="p-3 bg-[#FAF7F2] border border-[#EAE3D6] rounded-xl flex items-center gap-2.5 text-xs"
                  >
                    {/* Searchable Combobox chọn món */}
                    <DishSearchCombobox
                      dishes={dishes}
                      selectedDishId={item.dishId}
                      onSelect={(selected) => handleDishChange(idx, selected)}
                    />

                    {/* Ô số lượng */}
                    <div className="w-16 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={item.quantity}
                        onChange={(e) => handleQuantityChange(idx, Number(e.target.value))}
                        className="w-full px-2 py-2 bg-white border border-[#EAE3D6] rounded-xl text-center text-xs font-bold text-[#8E2813] focus:outline-none focus:border-[#8E2813]"
                        title="Số lượng phần"
                      />
                    </div>

                    {/* Nút xóa dòng */}
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-2 text-[#8A8175] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Xóa món này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Tạm tính tổng tiền */}
              <div className="mt-3 p-3 bg-[#FAF7F2] border border-[#EAE3D6] rounded-xl flex items-center justify-between text-xs">
                <span className="font-semibold text-[#6E6359]">Tổng tiền tạm tính:</span>
                <span className="text-sm font-extrabold text-[#8E2813]">
                  {new Intl.NumberFormat('vi-VN').format(totalPrice)} VNĐ
                </span>
              </div>
            </div>

            {/* Ghi chú chung */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#3C342F]">
                  Ghi Chú Phục Vụ / Bếp
                </label>
                <span
                  className={`text-[11px] font-semibold ${
                    note.length >= 255 ? 'text-[#C23924]' : 'text-[#8A8175]'
                  }`}
                >
                  {note.length}/255 ký tự
                </span>
              </div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={255}
                placeholder="Ví dụ: Không hành, ít cay, lên món nhanh..."
                className={`w-full px-3.5 py-2.5 bg-[#FAF7F2] border ${
                  note.length >= 255
                    ? 'border-[#C23924] focus:border-[#C23924]'
                    : 'border-[#EAE3D6] focus:border-[#8E2813]'
                } rounded-xl text-xs text-[#26201E] placeholder-[#A89E92] focus:outline-none transition-colors`}
              />
              {note.length >= 255 && (
                <p className="mt-1 text-[11px] text-[#C23924] font-medium">
                  Đã đạt giới hạn tối đa 255 ký tự cho phép.
                </p>
              )}
            </div>
          </>
        )}

        {/* Nút hành động */}
        <div className="pt-3 border-t border-[#F0EAE1] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 border border-[#EAE3D6] text-xs font-bold text-[#6E6359] hover:bg-[#F5EFE6] rounded-xl transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={isSubmitting || isLoadingData}
            className="px-5 py-2 bg-[#8E2813] hover:bg-[#73200F] text-white text-xs font-bold rounded-xl shadow-xs disabled:opacity-50 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSubmitting ? 'Đang tạo đơn...' : 'Xác Nhận Tạo Đơn'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function CreateOrderModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateOrderModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <CreateOrderContent onClose={onClose} onSubmit={onSubmit} />
    </div>
  );
}
