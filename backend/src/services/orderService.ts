import { menuModel } from '../models/menuModel';
import { orderModel } from '../models/orderModel';
import { tableModel } from '../models/tableModel';
import { OrderItemInput, OrderStatus } from '../types';
import { AppError } from '../utils/appError';
import { emitOrderCreated, emitOrderStatusUpdated } from '../events/orderEvents';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const parseId = (value: unknown, field: string) => {
    const result = Number(value); if (!Number.isInteger(result) || result <= 0)
        throw new AppError(`${field} khong hop le.`, 400);
    return result;
};

export const orderService = {
    async getById(idValue: unknown) {
        const order = await orderModel.getById(parseId(idValue, 'Ma don'));
        if (!order) throw new AppError('Khong tim thay don hang.', 404);
        return order;
    },
    async listByTable(tableIdValue: unknown, onlyUnpaid: boolean = true) {
        return orderModel.listByTable(parseId(tableIdValue, 'Ma ban'), onlyUnpaid);
    },
    async listAll(status?: string) {
        return orderModel.listAll(status);
    },
    async createOrder(tableIdValue: unknown, items: unknown, tableNoteValue?: unknown) {
        const tableId = parseId(tableIdValue, 'Ma ban');
        if (!Array.isArray(items) || items.length === 0) throw new AppError('Don hang phai co it nhat mot mon.', 400);
        const table = await tableModel.findById(tableId);
        if (!table) throw new AppError('Khong tim thay ban.', 404);

        const tableNote = typeof tableNoteValue === 'string' ? tableNoteValue.trim() : '';

        const validatedItems = items.map((item: OrderItemInput) => {
            const dishId = parseId(item?.ma_mon, 'Ma mon');
            const quantity = parseId(item?.so_luong, 'So luong');
            if (item.ghi_chu !== undefined && typeof item.ghi_chu !== 'string')
                throw new AppError('Ghi chu khong hop le.', 400);
            const customPrice = item.don_gia !== undefined ? Number(item.don_gia) : undefined;
            if (customPrice !== undefined && (!Number.isFinite(customPrice) || customPrice < 0)) {
                throw new AppError('Don gia khong hop le.', 400);
            }

            // Ưu tiên ghi chú riêng của món; nếu không có thì lấy ghi chú bàn
            const rawNote = (item.ghi_chu?.trim() || tableNote || '').trim();
            // Cắt tối đa 255 ký tự để đảm bảo tương thích varchar(255) trong CSDL
            const note = rawNote ? rawNote.slice(0, 255) : null;

            return { dishId, quantity, customPrice, note };
        });
        const dishes = await menuModel.getDishesByIds([...new Set(validatedItems.map(item => item.dishId))]);
        if (dishes.length !== new Set(validatedItems.map(item => item.dishId)).size)
            throw new AppError('Mot hoac nhieu mon an khong ton tai.', 400);
        const dishMap = new Map(dishes.map(dish => [dish.ma_mon, dish]));
        for (const item of validatedItems) {
            const dish = dishMap.get(item.dishId);
            if (!dish || normalize(dish.trang_thai) !== 'con mon')
                throw new AppError(`Mon ${dish?.ten_mon ?? item.dishId} da het.`, 400);
        }
        const itemsWithPrice = validatedItems.map(item => {
            const basePrice = Number(dishMap.get(item.dishId)!.gia);
            const unitPrice = item.customPrice !== undefined && item.customPrice >= basePrice ? item.customPrice : basePrice;
            return { ...item, unitPrice };
        });
        const subtotal = itemsWithPrice.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
        const vat = Math.round(subtotal * 0.08);
        const total = subtotal + vat;
        const order = await orderModel.createOrder({ ma_ban: tableId, tong_tien: total, trang_thai: 'Cho xac nhan' });
        try {
            await orderModel.createDetails(itemsWithPrice.map(item => ({ ma_don: order.ma_don, ma_mon: item.dishId, so_luong: item.quantity, don_gia: item.unitPrice, ghi_chu: item.note })));
            await tableModel.update(tableId, { trang_thai: 'Dang phuc vu' });
            const createdOrder = await orderModel.getById(order.ma_don);
            if (!createdOrder) throw new Error('Khong the tai lai don hang vua tao.');

            emitOrderCreated({
                ma_don: order.ma_don,
                ma_ban: tableId,
                ten_ban: table.ten_ban,
                tong_tien: total,
                thoi_gian_tao: order.thoi_gian_tao,
                trang_thai: order.trang_thai,
                items: itemsWithPrice.map(item => ({
                    ten_mon: dishMap.get(item.dishId)!.ten_mon,
                    so_luong: item.quantity,
                    don_gia: item.unitPrice,
                    ghi_chu: item.note,
                })),
            });

            return createdOrder;
        } catch (error) {
            await orderModel.deleteOrder(order.ma_don).catch(() => undefined);
            throw error;
        }
    },
    async updateStatus(orderIdValue: unknown, status: unknown, employeeId: number) {
        const orderId = parseId(orderIdValue, 'Ma don');
        if (typeof status !== 'string' || !['Dang chuan bi', 'Dang phuc vu', 'Hoan tat', 'Da huy'].includes(status)) throw new AppError('Trang thai don hang khong hop le.', 400);
        const order = await orderModel.getById(orderId);
        if (!order) throw new AppError('Khong tim thay don hang.', 404);
        const updated = await orderModel.updateStatus(orderId, status as OrderStatus, employeeId);
        // Chỉ khi đơn bị hủy và bàn không còn đơn nào khác thì mới đưa bàn về Trong.
        // Đối với 'Hoan tat', bàn vẫn giữ 'Dang phuc vu' để tiếp tục tích lũy bill cho khách cho tới khi nhân viên đổi trạng thái bàn sang 'Trong'.
        if (status === 'Da huy') {
            const activeOrders = await orderModel.listByTable(order.ma_ban);
            if (!activeOrders.some(item => item.ma_don !== orderId && item.trang_thai !== 'Da huy')) {
                await tableModel.update(order.ma_ban, { trang_thai: 'Trong' });
            }
        }
        emitOrderStatusUpdated({
            ma_don: orderId,
            ma_ban: order.ma_ban,
            trang_thai: status,
        });
        return updated;
    },
    parseId,
};
