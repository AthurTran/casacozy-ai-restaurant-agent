import { API_BASE_URL } from '@/lib/utils';
import { CallStaffRequest, CallStaffResponse, TableDetail, TableValidationResult } from '@/types/table';

const SUPABASE_REST_URL = 'https://fdvfadjkxtcgpcgsxjdl.supabase.co/rest/v1';
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_KEY ||
  'sb_publishable_DHrdb7g-sK3WP8BTRBd90Q_nVWo5krB';

export const tableService = {
  /**
   * Format table identifier into standard display (e.g. "5" -> "Bàn số 05")
   */
  formatTableDisplay(rawInput?: string | number | null): string {
    if (!rawInput) return 'Bàn số 05';

    const str = String(rawInput).trim();
    if (!str) return 'Bàn số 05';

    // If it's already "Bàn số XX" or "Bàn XX"
    if (str.toLowerCase().startsWith('bàn')) {
      const matchNumber = str.match(/\d+/);
      if (matchNumber) {
        const num = parseInt(matchNumber[0], 10);
        return `Bàn số ${num < 10 ? '0' + num : num}`;
      }
      return str;
    }

    // If it's just a number
    const num = parseInt(str, 10);
    if (!isNaN(num) && num > 0) {
      return `Bàn số ${num < 10 ? '0' + num : num}`;
    }

    return `Bàn số ${str}`;
  },

  /**
   * Extract numeric id from table string (e.g. "Bàn 08", "8", "ban_8" -> 8)
   */
  extractTableNumber(input: string | number): number | null {
    if (typeof input === 'number') {
      return Number.isInteger(input) && input > 0 ? input : null;
    }
    const str = String(input).trim();
    const match = str.match(/\d+/);
    if (match) {
      const num = parseInt(match[0], 10);
      return !isNaN(num) && num > 0 ? num : null;
    }
    return null;
  },

  /**
   * Xác thực bàn ăn có thực sự tồn tại trong CSDL hay không (Hướng 1)
   * Kiểm tra Backend API trước, nếu Backend offline thì fallback sang Supabase REST
   */
  async validateTable(rawInput: string | number): Promise<TableValidationResult> {
    const num = this.extractTableNumber(rawInput);
    const displayLabel = this.formatTableDisplay(rawInput);

    // 1. Thử gọi qua Backend API
    try {
      if (num !== null) {
        const res = await fetch(`${API_BASE_URL}/tables/${num}`);
        if (res.status === 404) {
          return {
            isValid: false,
            message: `${displayLabel} không tồn tại hoặc đã bị xóa khỏi hệ thống. Vui lòng quét lại hoặc liên hệ nhân viên!`,
          };
        }
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            return {
              isValid: true,
              table: json.data,
            };
          }
        }
      }
    } catch {
      // Backend offline hoặc lỗi mạng -> tiếp tục fallback sang Supabase
    }

    // 2. Fallback trực tiếp sang Supabase REST nếu Backend không phản hồi
    try {
      if (num !== null) {
        const supaRes = await fetch(
          `${SUPABASE_REST_URL}/ban?ma_ban=eq.${num}&select=*`,
          {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
          }
        );
        if (supaRes.ok) {
          const list = await supaRes.json();
          if (Array.isArray(list) && list.length > 0) {
            return {
              isValid: true,
              table: list[0],
            };
          }
          return {
            isValid: false,
            message: `${displayLabel} không tồn tại hoặc đã bị xóa khỏi hệ thống. Vui lòng quét lại hoặc liên hệ nhân viên!`,
          };
        }
      } else {
        // Trường hợp tên bàn dạng chữ không có số
        const textParam = String(rawInput).trim();
        const supaRes = await fetch(
          `${SUPABASE_REST_URL}/ban?ten_ban=ilike.*${encodeURIComponent(textParam)}*&select=*`,
          {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
          }
        );
        if (supaRes.ok) {
          const list = await supaRes.json();
          if (Array.isArray(list) && list.length > 0) {
            return {
              isValid: true,
              table: list[0],
            };
          }
        }
      }
    } catch {
      // Supabase cũng không truy cập được
    }

    return {
      isValid: false,
      message: `${displayLabel} không tồn tại hoặc hệ thống không thể xác nhận mã bàn này. Vui lòng thử lại!`,
    };
  },

  /**
   * Fetch table info from backend
   */
  async getTableById(id: string | number): Promise<TableDetail | null> {
    const result = await this.validateTable(id);
    return result.isValid ? result.table || null : null;
  },

  /**
   * Send a call-staff request to waiters
   */
  async callStaff(request: CallStaffRequest): Promise<CallStaffResponse> {
    try {
      const res = await fetch(`${API_BASE_URL}/tables/call-staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });

      if (res.ok) {
        const data = await res.json();
        return {
          success: true,
          message: data.message || `Đã gửi yêu cầu gọi nhân viên cho ${request.tableName}!`,
          timestamp: new Date().toISOString(),
        };
      }

      return {
        success: false,
        message: 'Máy chủ phản hồi không thành công. Vui lòng thử lại sau!',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        success: false,
        message: 'Không thể kết nối đến máy chủ. Vui lòng gọi trực tiếp nhân viên!',
        timestamp: new Date().toISOString(),
      };
    }
  },
};
