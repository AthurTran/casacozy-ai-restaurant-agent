'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTableSession } from '@/hooks/useTableSession';
import { tableService } from '@/services/tableService';
import { WelcomeScreen } from '@/components/welcome/WelcomeScreen';
import { TableCheckInScreen } from '@/components/checkin/TableCheckInScreen';

function HomePageContent() {
  const searchParams = useSearchParams();
  const { setTable } = useTableSession();

  // null: đang đọc trạng thái ban đầu để tránh chớp giật giao diện (hydration)
  // false: hiển thị màn hình Cổng Quét QR & Nhận Diện Bàn
  // true: đã xác nhận số bàn -> hiển thị màn hình Chào mừng (WelcomeScreen)
  const [hasConfirmedTable, setHasConfirmedTable] = useState<boolean | null>(null);
  const [tableError, setTableError] = useState<string | null>(null);

  useEffect(() => {
    const tableParam = searchParams.get('table') || searchParams.get('b') || searchParams.get('ban');
    const forceScan = searchParams.get('scan') === 'true' || searchParams.get('recheckin') === 'true';

    // 1. Nếu trên URL có truyền số bàn (do quét mã QR dẫn trực tiếp hoặc query param)
    if (tableParam) {
      setHasConfirmedTable(null);
      tableService.validateTable(tableParam).then((res) => {
        if (res.isValid) {
          setTable(String(res.table?.ma_ban || tableParam));
          setHasConfirmedTable(true);
          setTableError(null);
        } else {
          setTableError(
            res.message ||
              `Bàn số ${tableParam} không tồn tại hoặc đã bị xóa khỏi hệ thống. Vui lòng quét lại!`
          );
          setHasConfirmedTable(false);
        }
      });
      return;
    }

    // 2. Nếu có cờ ép buộc quét lại
    if (forceScan) {
      setHasConfirmedTable(false);
      return;
    }

    // 3. Khách truy cập vào trang chủ mà không có mã bàn trên URL
    // Mở Cổng Quét QR & Nhập số bàn lúc đầu, nhưng giữ nguyên màn hình Chào mừng nếu vừa xác nhận thành công
    setHasConfirmedTable((prev) => (prev === true ? true : false));
  }, [searchParams, setTable]);

  const handleTableConfirmed = (tableId: string) => {
    setTable(tableId);
    setHasConfirmedTable(true);
    setTableError(null);
  };

  const handleChangeTable = () => {
    setHasConfirmedTable(false);
    setTableError(null);
  };

  // Tránh hydration mismatch khi Next.js render trên server
  if (hasConfirmedTable === null) {
    return (
      <div className="h-screen w-full bg-[#EAE3D9] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-[#8E2813] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold text-[#8E2813]">Đang kiểm tra thông tin bàn ăn...</span>
      </div>
    );
  }

  // Nếu chưa có bàn -> Hiển thị Cổng nhận diện bàn & quét QR
  if (!hasConfirmedTable) {
    return (
      <TableCheckInScreen
        onTableConfirmed={handleTableConfirmed}
        bannerError={tableError}
      />
    );
  }

  // Đã có bàn -> Hiển thị Màn hình Chào mừng & Gọi món
  return <WelcomeScreen onChangeTable={handleChangeTable} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full bg-[#EAE3D9] flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-[#8E2813] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <HomePageContent />
    </Suspense>
  );
}
