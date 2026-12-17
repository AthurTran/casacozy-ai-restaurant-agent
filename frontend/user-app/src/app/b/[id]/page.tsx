'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, QrCode } from 'lucide-react';
import { useTableSession } from '@/hooks/useTableSession';
import { tableService } from '@/services/tableService';
import { WelcomeScreen } from '@/components/welcome/WelcomeScreen';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function TableQrPage({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { setTable } = useTableSession();

  const [status, setStatus] = useState<'LOADING' | 'VALID' | 'INVALID'>('LOADING');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    let ignore = false;
    if (id) {
      tableService.validateTable(id).then((res) => {
        if (ignore) return;
        if (res.isValid) {
          setTable(String(res.table?.ma_ban || id));
          setStatus('VALID');
        } else {
          setErrorMessage(
            res.message ||
              `Bàn số ${id} không tồn tại hoặc đã bị xóa khỏi hệ thống. Vui lòng quét lại mã khác!`
          );
          setStatus('INVALID');
        }
      });
    }

    return () => {
      ignore = true;
    };
  }, [id, setTable]);

  if (status === 'LOADING') {
    return (
      <div className="h-screen w-full bg-[#EAE3D9] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-[#8E2813] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold text-[#8E2813]">Đang kiểm tra bàn ăn...</span>
      </div>
    );
  }

  if (status === 'INVALID') {
    return (
      <div className="h-screen w-full bg-[#EAE3D9] flex justify-center items-center p-4">
        <div className="w-full max-w-[380px] bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3D6] shadow-md text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mb-4 shadow-2xs">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-[#231F20] mb-2">Bàn ăn không tồn tại</h2>
          <p className="text-xs text-[#6E6357] leading-relaxed mb-6">{errorMessage}</p>
          <button
            type="button"
            onClick={() => router.push('/?scan=true')}
            className="w-full py-3 px-4 bg-[#8E2813] hover:bg-[#73200F] text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
          >
            <QrCode className="w-4 h-4" />
            <span>Quét lại mã QR bàn khác</span>
          </button>
        </div>
      </div>
    );
  }

  return <WelcomeScreen />;
}
