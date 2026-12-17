import { DishItem, DishStatus } from '@/types/dish';
import { authService } from './authService';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface BackendDish {
  ma_mon: number;
  ma_nhom: number;
  ten_mon: string;
  gia: number;
  hinh_anh?: string | null;
  trang_thai: string;
  mo_ta?: string | null;
  nhommon?: { ma_nhom: number; ten_nhom: string };
}

const mapStatusToEnum = (statusRaw?: string): { status: DishStatus; statusText: string } => {
  if (!statusRaw) return { status: 'AVAILABLE', statusText: 'Đang phục vụ' };
  const s = statusRaw.toLowerCase();
  if (s.includes('hết')) return { status: 'OUT_OF_STOCK', statusText: 'Tạm hết món' };
  if (s.includes('ẩn') || s.includes('ngưng')) return { status: 'HIDDEN', statusText: 'Đã ẩn (Kho)' };
  return { status: 'AVAILABLE', statusText: 'Đang phục vụ' };
};

export const dishService = {
  /**
   * Lấy danh sách món ăn từ Backend API (cổng 5000)
   */
  async getDishList(): Promise<DishItem[]> {
    const token = authService.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/menu/dishes`, {
      headers,
    });

    if (!response.ok) {
      throw new Error(`Không thể kết nối đến máy chủ Backend (Mã lỗi ${response.status}).`);
    }

    const resJson = await response.json();
    if (!resJson.success || !Array.isArray(resJson.data)) {
      throw new Error(resJson.message || 'Dữ liệu thực đơn món ăn không hợp lệ.');
    }

    const dbDishes = resJson.data as BackendDish[];

    return dbDishes.map((item, index) => {
      const { status, statusText } = mapStatusToEnum(item.trang_thai);
      const formattedCode = `#MA-${String(item.ma_mon || index + 1).padStart(2, '0')}`;
      const formattedPrice = `${new Intl.NumberFormat('vi-VN').format(item.gia || 0)} VNĐ`;

      return {
        id: String(item.ma_mon || index + 1),
        code: formattedCode,
        name: item.ten_mon,
        subtitle: item.mo_ta || '',
        categoryId: item.ma_nhom || 1,
        categoryName: item.nhommon?.ten_nhom || 'Món đặc biệt',
        price: item.gia || 0,
        formattedPrice,
        image: item.hinh_anh || null,
        status,
        statusText,
      };
    });
  },
};
