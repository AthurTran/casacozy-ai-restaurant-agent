'use client';

import React, { useEffect, useState } from 'react';
import { Utensils, Clock, RefreshCw, ArrowLeft, ChevronRight, CookingPot, TrendingUp, ReceiptText } from 'lucide-react';
import { useTableSession } from '@/hooks/useTableSession';
import { API_BASE_URL } from '@/lib/utils';
import { OrderTrackingScreen } from '@/components/tracking/OrderTrackingScreen';
import { subscribeToTableOrderChanges } from '@/lib/realtime';

interface OrderedItem {
  ma_ct?: number;
  ma_chi_tiet?: number;
  ma_mon?: number;
  ten_mon?: string;
  monan?: {
    ma_mon?: number;
    ten_mon: string;
    hinh_anh?: string;
  };
  so_luong: number;
  don_gia: number;
  ghi_chu?: string;
  trang_thai?: string;
}

interface TableOrder {
  ma_don: number;
  trang_thai: string;
  trang_thai_thanh_toan?: string;
  thoi_gian_tao: string;
  tong_tien: number;
  chitietdonhang?: OrderedItem[];
}

interface OrderedDishesScreenProps {
  onBackToMenu: () => void;
  initialOrderId?: number;
}

export function OrderedDishesScreen({ onBackToMenu, initialOrderId }: OrderedDishesScreenProps) {
  const { tableName, tableNumber } = useTableSession();
  const [orders, setOrders] = useState<TableOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // Quản lý trạng thái mở Màn hình theo dõi trạng thái chi tiết (khung tiến độ như mockup)
  const [isViewingTracking, setIsViewingTracking] = useState(Boolean(initialOrderId));
  const [focusedOrderId, setFocusedOrderId] = useState<number | undefined>(initialOrderId);

  useEffect(() => {
    if (initialOrderId) {
      setFocusedOrderId(initialOrderId);
      setIsViewingTracking(true);
    }
  }, [initialOrderId]);

  useEffect(() => {
    let ignore = false;
    const rawNum = parseInt(String(tableNumber).replace(/\D/g, ''), 10);
    const ma_ban = isNaN(rawNum) || rawNum <= 0 ? 5 : rawNum;

    fetch(`${API_BASE_URL}/orders/table/${ma_ban}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!ignore && json?.data) {
          setOrders(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [tableNumber, reloadKey]);

  // Lắng nghe sự kiện realtime Socket.IO từ bếp/thu ngân: Tự động cập nhật tiến độ món của bàn
  useEffect(() => {
    const rawNum = parseInt(String(tableNumber).replace(/\D/g, ''), 10);
    const ma_ban = isNaN(rawNum) || rawNum <= 0 ? 5 : rawNum;

    return subscribeToTableOrderChanges(ma_ban, () => {
      setReloadKey((k) => k + 1);
    });
  }, [tableNumber]);

  const handleRefresh = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const handleOpenTracking = (orderId?: number) => {
    setFocusedOrderId(orderId);
    setIsViewingTracking(true);
  };

  const handleCloseTracking = () => {
    setIsViewingTracking(false);
    setFocusedOrderId(undefined);
  };

  // Nếu đang mở màn hình theo dõi trạng thái đơn hàng chi tiết
  if (isViewingTracking) {
    return (
      <OrderTrackingScreen
        onBack={handleCloseTracking}
        onGoToMenu={onBackToMenu}
        focusedOrderId={focusedOrderId}
      />
    );
  }

  // Helper kiểm tra đơn đã hủy hoặc đã thanh toán
  const isCancelledOrder = (ord: TableOrder) => {
    const s = (ord.trang_thai || '').toLowerCase();
    return s.includes('huy') || s.includes('cancel');
  };

  const isPaidOrder = (ord: TableOrder) => {
    const s = (ord.trang_thai_thanh_toan || '').toLowerCase();
    return s.includes('da thanh toan') || s.includes('paid');
  };

  // Các đơn hợp lệ thuộc phiên hiện tại và cần thanh toán (loại bỏ đơn hủy và đơn cũ đã thanh toán)
  const payableOrders = orders.filter((ord) => !isCancelledOrder(ord) && !isPaidOrder(ord));
  const cancelledOrdersCount = orders.filter(isCancelledOrder).length;

  // Tính tổng tiền món ăn trước thuế và VAT của các đợt gọi hợp lệ
  const totalItemCount = payableOrders.reduce(
    (count, ord) => count + (ord.chitietdonhang || []).reduce((c, item) => c + (item.so_luong || 1), 0),
    0
  );
  const rawDishesTotal = payableOrders.reduce(
    (sum, ord) =>
      sum +
      (ord.chitietdonhang || []).reduce((dSum, item) => dSum + (item.don_gia || 0) * (item.so_luong || 1), 0),
    0
  );
  const allOrdersGrandTotal = payableOrders.reduce(
    (sum, ord) => sum + (Number(ord.tong_tien) || 0),
    0
  );
  const allDishesSubtotal = rawDishesTotal > 0 ? rawDishesTotal : Math.round(allOrdersGrandTotal / 1.08);
  const allVatAmount = Math.max(0, allOrdersGrandTotal - allDishesSubtotal);

  return (
    <div className="w-full px-4 py-2.5 flex flex-col gap-3">
      {/* Header nhỏ nằm trong nội dung ở giữa */}
      <div className="w-full flex items-center justify-between pb-3 pt-1 border-b border-[#EFE9DF] mb-1">
        <button
          type="button"
          onClick={onBackToMenu}
          className="w-8 h-8 -ml-1 rounded-full hover:bg-black/5 active:scale-90 text-[#231F20] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Quay lại thực đơn"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>

        <h1 className="text-sm sm:text-base font-bold text-[#231F20] tracking-tight">
          Món đã gọi • {tableName}
        </h1>

        <button
          type="button"
          onClick={handleRefresh}
          className="w-8 h-8 rounded-full hover:bg-black/5 text-[#5C5046] flex items-center justify-center transition-colors cursor-pointer"
          title="Làm mới trạng thái"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#8B2323]' : ''}`} />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 pb-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#7A6E62]">
            <RefreshCw className="w-8 h-8 animate-spin text-[#8B2323] mb-3" />
            <p className="text-xs font-semibold">Đang cập nhật trạng thái món ăn...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="w-16 h-16 rounded-3xl bg-[#F5EFE6] flex items-center justify-center text-[#8B2323] mb-4 shadow-inner">
              <Clock className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-[#231F20]">
              Chưa có món nào đang phục vụ
            </h3>
            <p className="text-xs text-[#7A6E62] mt-1.5 max-w-[260px] leading-relaxed">
              Các món bạn đặt sẽ xuất hiện tại đây cùng trạng thái chế biến theo thời gian thực.
            </p>
            <button
              type="button"
              onClick={onBackToMenu}
              className="mt-6 px-5 py-2.5 rounded-xl bg-[#8B2323] hover:bg-[#781E1E] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Utensils className="w-4 h-4" />
              <span>Xem thực đơn gọi món</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {/* Banner nổi bật xem tiến độ toàn bàn gộp nhiều đợt gọi (như mockup) */}
            <button
              type="button"
              onClick={() => handleOpenTracking(undefined)}
              className="w-full bg-[#FAF4EC] hover:bg-[#F5EFE4] border border-[#E8DEC0] rounded-2xl p-3.5 flex items-center justify-between transition-all shadow-2xs text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#8B2323] text-white flex items-center justify-center shadow-xs shrink-0">
                  <CookingPot className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-extrabold text-[#231F20] tracking-tight group-hover:text-[#8B2323] transition-colors">
                    Theo dõi tiến độ phục vụ toàn bàn
                  </h4>
                  <p className="text-[11px] text-[#7A6E62] mt-0.5">
                    Xem thời gian ước tính, trạng thái bếp và tiến độ ra món ({payableOrders.length} đợt gọi
                    {cancelledOrdersCount > 0 ? `, ${cancelledOrdersCount} đợt đã hủy` : ''})
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8B2323] shrink-0 ml-1 transition-transform group-hover:translate-x-0.5" />
            </button>

            {/* Danh sách từng khung đơn hàng */}
            {orders.map((ord) => {
              const cancelled = isCancelledOrder(ord);

              return (
                <div
                  key={ord.ma_don}
                  onClick={() => !cancelled && handleOpenTracking(ord.ma_don)}
                  className={`rounded-2xl p-4 border transition-all ${
                    cancelled
                      ? 'bg-[#FAFAFA] border-[#E8E4DF] shadow-none opacity-85'
                      : 'bg-white border-[#EDE6DC] shadow-xs cursor-pointer hover:border-[#D5C7B7] hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#F0EBE1] mb-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-extrabold text-xs px-2 py-0.5 rounded-md border ${
                          cancelled
                            ? 'text-stone-500 bg-stone-100 border-stone-200'
                            : 'text-[#8B2323] bg-[#FDF2EC] border-[#F6D8C8]'
                        }`}
                      >
                        #DH{String(ord.ma_don).padStart(3, '0')}
                      </span>
                      <span className="text-[11px] text-[#8C7F72]">
                        {(() => {
                          if (!ord.thoi_gian_tao) return '';
                          const normalized = ord.thoi_gian_tao.includes('Z') || ord.thoi_gian_tao.includes('+')
                            ? ord.thoi_gian_tao
                            : `${ord.thoi_gian_tao}Z`;
                          return new Date(normalized).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                        })()}
                      </span>
                    </div>

                    {cancelled ? (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        Đã hủy
                      </span>
                    ) : (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        {ord.trang_thai}
                      </span>
                    )}
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-[#F7F2EA]">
                    {(ord.chitietdonhang || []).map((dishItem, i) => {
                      const dishName = dishItem.monan?.ten_mon || dishItem.ten_mon || 'Món ăn';
                      return (
                        <div key={dishItem.ma_ct || i} className="py-2 flex items-center justify-between text-xs">
                          <div>
                            <span
                              className={`font-bold ${
                                cancelled ? 'line-through text-stone-400' : 'text-[#231F20]'
                              }`}
                            >
                              {dishItem.so_luong}x {dishName}
                            </span>
                            {dishItem.ghi_chu && (
                              <p className="text-[10px] text-[#8C7F72] italic mt-0.5">
                                {dishItem.ghi_chu}
                              </p>
                            )}
                          </div>
                          <span
                            className={`font-semibold ${
                              cancelled ? 'line-through text-stone-400' : 'text-[#5C5046]'
                            }`}
                          >
                            {(dishItem.don_gia * dishItem.so_luong).toLocaleString('vi-VN')}đ
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Total */}
                  <div className="pt-2.5 mt-2 border-t border-[#F0EBE1] flex items-center justify-between text-xs">
                    <div className="flex flex-col">
                      <span className={cancelled ? 'font-semibold text-stone-500' : 'font-bold text-[#231F20]'}>
                        Tổng đơn
                      </span>
                      <span className="text-[10px] text-[#8C7F72] font-normal">
                        {cancelled ? (
                          <span className="text-rose-600 font-medium">Đã hủy • Không tính tiền</span>
                        ) : (
                          'Đã gồm VAT (8%)'
                        )}
                      </span>
                    </div>

                    {cancelled ? (
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs text-stone-400 line-through">
                          {Number(ord.tong_tien).toLocaleString('vi-VN')}đ
                        </span>
                        <span className="text-sm font-extrabold text-stone-500">0đ</span>
                      </div>
                    ) : (
                      <span className="text-sm font-extrabold text-[#8B2323]">
                        {Number(ord.tong_tien).toLocaleString('vi-VN')}đ
                      </span>
                    )}
                  </div>

                  {/* Thanh điều hướng theo dõi tiến độ chi tiết hoặc thông báo đơn hủy */}
                  {cancelled ? (
                    <div className="mt-2.5 pt-2 border-t border-dashed border-[#EFE8DD] flex items-center justify-between text-[11px] text-stone-400">
                      <span className="italic">Đơn hàng đã được xác nhận hủy (0đ vào hóa đơn)</span>
                      <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                        Không thanh toán
                      </span>
                    </div>
                  ) : (
                    <div className="mt-2.5 pt-2 border-t border-dashed border-[#EFE8DD] flex items-center justify-between text-[11px] text-[#8B2323] font-bold">
                      <span className="flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Xem tiến độ chế biến chi tiết</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#8B2323]" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Khung Tạm tính tổng cả bàn (Đầy đủ 3 dòng minh bạch VAT, chỉ tính đơn hợp lệ) */}
            <div className="pt-1 pb-4">
              <div className="bg-[#FAF4EC] rounded-2xl p-4 border border-[#EDE5D8] shadow-2xs">
                <div className="flex flex-col gap-2 text-xs sm:text-sm">
                  {/* Dòng 1: Tiền món ăn */}
                  <div className="flex items-center justify-between text-[#5C5046]">
                    <span>Tiền món ăn ({totalItemCount} món)</span>
                    <span className="font-semibold text-[#231F20]">
                      {allDishesSubtotal.toLocaleString('vi-VN')}đ
                    </span>
                  </div>

                  {/* Dòng 2: Thuế VAT (8%) */}
                  <div className="flex items-center justify-between text-[#5C5046]">
                    <span>Thuế VAT (8%)</span>
                    <span className="font-semibold text-[#231F20]">
                      +{allVatAmount.toLocaleString('vi-VN')}đ
                    </span>
                  </div>

                  {/* Đường phân cách */}
                  <div className="border-b border-[#EDE5D8] my-0.5" />

                  {/* Dòng 3: Tạm tính cả bàn */}
                  <div className="flex items-baseline justify-between pt-0.5">
                    <div className="flex flex-col">
                      <span className="font-bold text-xs sm:text-sm text-[#231F20] flex items-center gap-1.5">
                        <ReceiptText className="w-3.5 h-3.5 text-[#8B2323]" />
                        Tạm tính cả bàn ({payableOrders.length} đợt gọi)
                      </span>
                      {cancelledOrdersCount > 0 && (
                        <span className="text-[10px] text-[#8C7F72] mt-0.5 ml-5">
                          (Đã trừ {cancelledOrdersCount} đợt gọi bị hủy)
                        </span>
                      )}
                    </div>
                    <span className="text-base sm:text-lg font-black text-[#8B2323] tracking-tight">
                      {allOrdersGrandTotal.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
