import { API_BASE_URL } from '@/lib/utils';
import { EnhancedCartItem, OrderCreationResult } from '@/types/cart';

export const orderService = {
  /**
   * Calculate VAT & Service fee (8%)
   */
  calculateVat(subtotal: number): number {
    return Math.round(subtotal * 0.08);
  },

  /**
   * Submit table order to backend API
   */
  async submitOrder(
    tableIdInput: string | number,
    cartItems: EnhancedCartItem[],
    tableNote?: string
  ): Promise<OrderCreationResult> {
    const rawNum = parseInt(String(tableIdInput).replace(/\D/g, ''), 10);
    const ma_ban = isNaN(rawNum) || rawNum <= 0 ? 5 : rawNum;

    const trimmedTableNote = tableNote?.trim() ? tableNote.trim().slice(0, 255) : undefined;

    // Build items payload
    const items = cartItems.map((item) => {
      // Build detailed note combining selected options and kitchen note
      const optionTexts = item.selectedOptions.map((o) => o.optionName);
      if (item.note.trim()) {
        optionTexts.push(`Ghi chú: ${item.note.trim()}`);
      } else if (trimmedTableNote) {
        // Nếu món không có ghi chú riêng nhưng bàn có ghi chú chung, gắn ghi chú bàn vào món
        optionTexts.push(`Ghi chú bàn: ${trimmedTableNote}`);
      }
      const combinedNote = optionTexts.join(' • ');

      // Cắt an toàn tối đa 255 ký tự để đảm bảo khớp varchar(255) trong CSDL
      const safeNote = combinedNote.trim() ? combinedNote.trim().slice(0, 255) : undefined;

      return {
        ma_mon: item.dish.id,
        so_luong: item.quantity,
        don_gia: item.unitPrice,
        ghi_chu: safeNote,
      };
    });

    try {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ma_ban,
          items,
          ghi_chu_ban: trimmedTableNote,
        }),
      });

      const json = await res.json().catch(() => null);

      if (res.ok && json?.success) {
        const orderId = json.data?.ma_don;
        return {
          success: true,
          message: json.message || 'Đặt món thành công! Đơn hàng đã được chuyển tới quầy bếp.',
          orderId,
          orderCode: `#DH${String(orderId).padStart(3, '0')}`,
        };
      }

      return {
        success: false,
        message: json?.message || `Đặt món thất bại (Mã lỗi ${res.status}). Vui lòng thử lại!`,
      };
    } catch {
      return {
        success: false,
        message: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại kết nối mạng!',
      };
    }
  },
};
