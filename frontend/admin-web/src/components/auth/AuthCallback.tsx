'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserRole } from '@/types/auth';
import { authService } from '@/services/authService';

export function AuthCallback({ role }: { role: UserRole }) {
  const router = useRouter();
  const [message, setMessage] = useState('Đang xác nhận phiên đăng nhập...');
  const handoffRef = useRef<{ token: string | null; rememberMe: boolean } | null>(null);

  useEffect(() => {
    if (!handoffRef.current) {
      const parameters = new URLSearchParams(window.location.hash.slice(1));
      handoffRef.current = {
        token: parameters.get('handoff'),
        rememberMe: parameters.get('rememberMe') === 'true',
      };
      window.history.replaceState(null, '', window.location.pathname);
    }

    const handoffToken = handoffRef.current.token;
    const rememberMe = handoffRef.current.rememberMe;

    if (!handoffToken) {
      router.replace('/login');
      return;
    }

    let active = true;
    const exchange = async () => {
      const session = await authService.exchangeHandoffToken(handoffToken);
      if (!active) return;
      if (!session.success || !session.token || !session.user) {
        setMessage(session.message || 'Phiên bàn giao không hợp lệ hoặc đã hết hạn.');
        window.setTimeout(() => router.replace('/login'), 1500);
        return;
      }
      if (session.user.role !== role) {
        setMessage('Vai trò tài khoản không phù hợp với cổng này.');
        window.setTimeout(() => router.replace('/login'), 1500);
        return;
      }

      authService.saveSession(session.token, session.user, rememberMe);
      router.replace('/');
    };

    void exchange().catch(() => {
      if (active) {
        setMessage('Không thể xác nhận phiên đăng nhập với máy chủ.');
        window.setTimeout(() => router.replace('/login'), 1500);
      }
    });

    return () => {
      active = false;
    };
  }, [role, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] text-[#8E2813] font-semibold text-sm">
      {message}
    </div>
  );
}
