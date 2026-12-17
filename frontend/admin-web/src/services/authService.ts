import { LoginFormData, LoginResponse, AuthUser, UserRole } from '@/types/auth';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface BackendUser {
  ma_nv: string | number;
  ho_ten?: string | null;
  tai_khoan: string;
  vai_tro: string;
}

interface ApiResponse {
  success?: boolean;
  message?: string;
  token?: string;
  handoffToken?: string;
  user?: BackendUser;
}

// Cache để useSyncExternalStore không bị tạo object mới liên tục gây vòng lặp vô tận
let cachedRaw: string | null = null;
let cachedUser: AuthUser | null = null;

function mapBackendUser(value: unknown): AuthUser | null {
  if (!value || typeof value !== 'object') return null;
  const backendUser = value as Partial<BackendUser>;
  if (
    (typeof backendUser.ma_nv !== 'string' && typeof backendUser.ma_nv !== 'number') ||
    typeof backendUser.tai_khoan !== 'string' ||
    typeof backendUser.vai_tro !== 'string'
  ) {
    return null;
  }

  let role: UserRole;
  if (backendUser.vai_tro === 'ADMIN' || backendUser.vai_tro === 'QuanTriVien') {
    role = 'ADMIN';
  } else if (backendUser.vai_tro === 'MANAGER' || backendUser.vai_tro === 'QuanLy') {
    role = 'MANAGER';
  } else {
    return null;
  }

  const id = String(backendUser.ma_nv);
  return {
    id,
    name: backendUser.ho_ten || (role === 'MANAGER' ? 'Quản lý' : 'Quản trị viên'),
    email: backendUser.tai_khoan,
    employeeCode: `NV-${id.padStart(2, '0')}`,
    role,
  };
}

function saveSession(token: string, user: AuthUser, rememberMe: boolean) {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('auth_user');
  sessionStorage.removeItem('auth_token');
  sessionStorage.removeItem('auth_user');
  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem('auth_token', token);
  storage.setItem('auth_user', JSON.stringify(user));
  cachedRaw = null;
  cachedUser = null;
  notifyAuthChange();
}

function notifyAuthChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth_state_changed'));
  }
}

export const authService = {
  /**
   * Gọi API đăng nhập thật đến Backend (cổng 5000)
   */
  async login(data: LoginFormData): Promise<LoginResponse> {
    try {
      if (!data.identifier.trim() || !data.password.trim()) {
        return {
          success: false,
          message: 'Vui lòng nhập đầy đủ mã nhân viên/email và mật khẩu.',
        };
      }

      // 1. Gửi request POST sang Backend Express
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tai_khoan: data.identifier.trim(),
          mat_khau: data.password,
        }),
      });

      const result = (await response.json()) as ApiResponse;

      // 2. Nếu Backend trả về lỗi (400, 401, ...)
      if (!response.ok || !result.success) {
        return {
          success: false,
          message: result.message || 'Tài khoản hoặc mật khẩu không chính xác.',
        };
      }

      // 3. Chuẩn hóa dữ liệu User từ Backend (Supabase) về kiểu AuthUser của Frontend
      const user = mapBackendUser(result.user);
      if (!user || !result.token) {
        return { success: false, message: 'Tài khoản không có vai trò được hỗ trợ.' };
      }

      const handoffResponse = await fetch(`${API_BASE_URL}/auth/handoff`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${result.token}` },
      });
      const handoff = (await handoffResponse.json()) as ApiResponse;
      if (!handoffResponse.ok || !handoff.success || !handoff.handoffToken) {
        return {
          success: false,
          message: handoff.message || 'Không thể tạo phiên đăng nhập an toàn.',
        };
      }

      return {
        success: true,
        user,
        handoffToken: handoff.handoffToken,
      };
    } catch (error) {
      console.error('Lỗi khi gọi API đăng nhập:', error);
      return {
        success: false,
        message:
          'Không thể kết nối đến máy chủ Backend (cổng 5000). Vui lòng đảm bảo Backend đã được khởi động.',
      };
    }
  },

  async createHandoffToken(): Promise<string> {
    const token = this.getToken();
    if (!token) throw new Error('Phiên đăng nhập không hợp lệ.');
    const response = await fetch(`${API_BASE_URL}/auth/handoff`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = (await response.json()) as ApiResponse;
    if (!response.ok || !result.success || !result.handoffToken) {
      throw new Error(result.message || 'Không thể tạo phiên đăng nhập an toàn.');
    }
    return result.handoffToken;
  },

  async exchangeHandoffToken(handoffToken: string): Promise<LoginResponse> {
    const response = await fetch(`${API_BASE_URL}/auth/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handoffToken }),
    });
    const result = (await response.json()) as ApiResponse;
    const user = mapBackendUser(result.user);
    if (!response.ok || !result.success || !result.token || !user) {
      return {
        success: false,
        message: result.message || 'Phiên bàn giao không hợp lệ hoặc đã hết hạn.',
      };
    }
    return { success: true, token: result.token, user };
  },

  async validateSession(): Promise<LoginResponse> {
    const token = this.getToken();
    if (!token) {
      return { success: false, invalidSession: true, message: 'Chưa có phiên đăng nhập.' };
    }
    try {
      const response = await fetch(`${API_BASE_URL}/auth/session`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = (await response.json()) as ApiResponse;
      const user = mapBackendUser(result.user);
      if (!response.ok || !result.success || !user) {
        return {
          success: false,
          invalidSession: response.status === 401 || response.status === 403 || response.ok,
          message: result.message || 'Phiên đăng nhập không hợp lệ.',
        };
      }
      return { success: true, token, user };
    } catch {
      return { success: false, message: 'Không thể xác thực phiên đăng nhập với máy chủ.' };
    }
  },

  saveSession,

  getAppUrlForRole(role: UserRole): string {
    const isDevelopment = process.env.NODE_ENV === 'development';
    const fallback = role === 'ADMIN'
      ? (isDevelopment ? 'http://localhost:3000' : 'https://dacnpm-admin.vercel.app')
      : (isDevelopment ? 'http://localhost:3001' : 'https://dacnpm-manager.vercel.app');
    const configured = role === 'ADMIN'
      ? process.env.NEXT_PUBLIC_ADMIN_URL
      : process.env.NEXT_PUBLIC_MANAGER_URL;
    return (configured || fallback).replace(/\/+$/, '');
  },

  /**
   * Xóa sạch phiên đăng nhập khi người dùng nhấn Đăng xuất
   */
  async logout(): Promise<void> {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      sessionStorage.removeItem('auth_token');
      sessionStorage.removeItem('auth_user');
      cachedRaw = null;
      cachedUser = null;
      notifyAuthChange();
    }
  },

  /**
   * Lấy thông tin user hiện tại đang đăng nhập từ bộ nhớ trình duyệt (có cache reference)
   */
  getCurrentUser(): AuthUser | null {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
    if (!userStr) {
      cachedRaw = null;
      cachedUser = null;
      return null;
    }
    // Nếu chuỗi trong storage không đổi -> trả về đúng reference cũ để tránh re-render vô tận
    if (userStr === cachedRaw && cachedUser) {
      return cachedUser;
    }
    try {
      const parsed = JSON.parse(userStr) as unknown;
      if (!parsed || typeof parsed !== 'object') {
        cachedRaw = null;
        cachedUser = null;
        return null;
      }
      const user = parsed as Partial<AuthUser>;
      if (
        typeof user.id !== 'string' ||
        typeof user.name !== 'string' ||
        typeof user.email !== 'string' ||
        (user.role !== 'ADMIN' && user.role !== 'MANAGER')
      ) {
        cachedRaw = null;
        cachedUser = null;
        return null;
      }
      cachedUser = user as AuthUser;
      cachedRaw = userStr;
      return cachedUser;
    } catch {
      cachedRaw = null;
      cachedUser = null;
      return null;
    }
  },

  /**
   * Lấy Token JWT thật của phiên làm việc
   */
  getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
  },

  /**
   * Cập nhật thông tin cá nhân (họ tên)
   */
  async updateProfile(name: string): Promise<{ success: boolean; message?: string; user?: AuthUser }> {
    try {
      const token = this.getToken();
      if (!token) return { success: false, message: 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.' };

      const response = await fetch(`${API_BASE_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ho_ten: name.trim() }),
      });

      const resJson = (await response.json()) as ApiResponse;
      if (!response.ok || !resJson.success) {
        return { success: false, message: resJson.message || 'Cập nhật thông tin thất bại.' };
      }

      // Cập nhật lại local user
      const currentUser = this.getCurrentUser();
      if (currentUser) {
        const updatedUser: AuthUser = {
          ...currentUser,
          name: name.trim(),
        };
        const hasLocalStorage = !!localStorage.getItem('auth_user');
        if (hasLocalStorage) {
          localStorage.setItem('auth_user', JSON.stringify(updatedUser));
        } else {
          sessionStorage.setItem('auth_user', JSON.stringify(updatedUser));
        }
        cachedRaw = null;
        cachedUser = null;
        notifyAuthChange();
      }

      return { success: true, message: 'Cập nhật thông tin thành công!' };
    } catch (error) {
      console.error('Lỗi khi cập nhật profile:', error);
      return { success: false, message: 'Không thể kết nối đến máy chủ Backend.' };
    }
  },

  /**
   * Đổi mật khẩu cá nhân
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message?: string }> {
    try {
      const token = this.getToken();
      if (!token) return { success: false, message: 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.' };

      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const resJson = await response.json();
      if (!response.ok || !resJson.success) {
        return { success: false, message: resJson.message || 'Đổi mật khẩu thất bại.' };
      }

      return { success: true, message: 'Đổi mật khẩu thành công!' };
    } catch (error) {
      console.error('Lỗi khi đổi mật khẩu:', error);
      return { success: false, message: 'Không thể kết nối đến máy chủ Backend.' };
    }
  },
};
