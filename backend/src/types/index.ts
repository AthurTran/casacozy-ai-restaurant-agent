export type UserRole = 'QuanLy' | 'QuanTriVien' | 'MANAGER' | 'ADMIN';

export function normalizeRole(role: unknown): 'MANAGER' | 'ADMIN' | null {
    if (role === 'QuanLy' || role === 'MANAGER') return 'MANAGER';
    if (role === 'QuanTriVien' || role === 'ADMIN') return 'ADMIN';
    return null;
}

export interface AuthenticatedRequest extends Request {
    user?: { id: number; role: UserRole; username: string };
}

export interface OrderItemInput {
    ma_mon: number;
    so_luong: number;
    don_gia?: number;
    ghi_chu?: string;
}

export const ORDER_STATUSES = ['Cho xac nhan', 'Dang chuan bi', 'Dang phuc vu', 'Hoan tat', 'Da huy'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
import { Request } from 'express';
