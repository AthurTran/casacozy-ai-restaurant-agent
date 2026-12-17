'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { UserRole } from '@/types/auth';
import { authService } from '@/services/authService';

export function AuthGuard({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [accessState, setAccessState] = useState<{
    pathname: string;
    authorized: boolean;
    errorMessage?: string;
  } | null>(null);
  const isPublicRoute = pathname === '/login' || pathname === '/auth/callback';

  useEffect(() => {
    if (isPublicRoute) {
      return;
    }

    let active = true;

    const validate = async () => {
      const session = await authService.validateSession();
      if (!active) return;

      if (!session.success || !session.user || !session.token) {
        if (session.invalidSession) {
          await authService.logout();
          if (active) router.replace('/login');
        } else {
          setAccessState({
            pathname,
            authorized: false,
            errorMessage: session.message || 'Không thể xác thực phiên đăng nhập.',
          });
        }
        return;
      }

      const rememberMe = Boolean(localStorage.getItem('auth_token'));
      authService.saveSession(session.token, session.user, rememberMe);

      if (session.user.role !== role) {
        try {
          const handoffToken = await authService.createHandoffToken();
          if (!active) return;
          const fragment = new URLSearchParams({
            handoff: handoffToken,
            rememberMe: String(rememberMe),
          });
          window.location.replace(
            `${authService.getAppUrlForRole(session.user.role)}/auth/callback#${fragment.toString()}`
          );
        } catch {
          await authService.logout();
          if (active) {
            setAccessState({
              pathname,
              authorized: false,
              errorMessage: 'Không thể chuyển phiên đăng nhập sang cổng phù hợp.',
            });
            router.replace('/login');
          }
        }
        return;
      }

      setAccessState({ pathname, authorized: true });
    };

    void validate();
    return () => {
      active = false;
    };
  }, [isPublicRoute, pathname, role, router]);

  if (isPublicRoute) return children;
  if (accessState?.pathname !== pathname || !accessState.authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] text-[#8E2813] font-semibold text-sm">
        {accessState?.pathname === pathname && accessState.errorMessage
          ? accessState.errorMessage
          : 'Đang xác thực quyền truy cập...'}
      </div>
    );
  }
  return children;
}
