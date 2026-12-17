export type DishStatus = 'AVAILABLE' | 'OUT_OF_STOCK' | 'HIDDEN';

export interface DishItem {
  id: string;               // ID món ăn (ví dụ: '1')
  code: string;             // Mã món hiển thị (ví dụ: '#MA-01')
  name: string;             // Tên món ăn (ví dụ: 'Lẩu cá kèo')
  subtitle?: string;        // Tên phụ/mô tả ngắn
  categoryId: number;       // Mã nhóm/danh mục
  categoryName: string;     // Tên nhóm món (ví dụ: 'Lẩu')
  price: number;            // Giá niêm yết dạng số (ví dụ: 300000)
  formattedPrice: string;   // Giá niêm yết định dạng (ví dụ: '300.000 VNĐ')
  image?: string | null;    // Đường dẫn hình ảnh hoặc ảnh mẫu
  status: DishStatus;       // Trạng thái: AVAILABLE, OUT_OF_STOCK, HIDDEN
  statusText: string;       // Nhãn tiếng Việt: 'Đang phục vụ', 'Tạm hết món', 'Đã ẩn (Kho)'
}
