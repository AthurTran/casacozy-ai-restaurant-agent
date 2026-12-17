import { menuModel } from '../models/menuModel';
import { orderModel } from '../models/orderModel';
import { tableModel } from '../models/tableModel';
import { AppError } from '../utils/appError';

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function postToAiService<T>(path: string, body: unknown): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${AI_SERVICE_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(25000),
        });
    } catch (err) {
        throw new AppError(
            `Không thể kết nối đến AI Service (${AI_SERVICE_URL}). Vui lòng khởi chạy ai-service trước.`,
            503
        );
    }

    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new AppError(`AI Service trả về lỗi (${response.status}): ${text || response.statusText}`, 502);
    }

    return (await response.json()) as T;
}

async function getFromAiService<T>(path: string): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${AI_SERVICE_URL}${path}`, {
            method: 'GET',
            signal: AbortSignal.timeout(10000),
        });
    } catch {
        throw new AppError(
            `Không thể kết nối đến AI Service (${AI_SERVICE_URL}). Vui lòng khởi chạy ai-service trước.`,
            503
        );
    }

    if (!response.ok) {
        throw new AppError(`AI Service trả về lỗi (${response.status}).`, 502);
    }
    return (await response.json()) as T;
}

function normalizeMenuDishes(rawDishes: any[]) {
    return (rawDishes || []).map((d: any) => ({
        ma_mon: Number(d.ma_mon),
        ten_mon: String(d.ten_mon || ''),
        gia: Number(d.gia || 0),
        trang_thai: String(d.trang_thai || 'Còn món'),
        mo_ta: d.mo_ta ?? null,
        hinh_anh: d.hinh_anh ?? null,
        ma_nhom: d.ma_nhom ? Number(d.ma_nhom) : d.nhommon?.ma_nhom ?? null,
        ten_nhom: d.nhommon?.ten_nhom ?? null,
    }));
}

export const aiService = {
    async health() {
        return getFromAiService('/health');
    },

    async metrics() {
        return getFromAiService('/api/v1/metrics');
    },

    async waiterChat(input: {
        message: string;
        cart?: Array<{ ma_mon: number; ten_mon?: string; so_luong?: number; gia?: number }>;
        history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        table_name?: string;
    }) {
        const rawDishes = await menuModel.listDishes();
        const menu = normalizeMenuDishes(rawDishes);

        return postToAiService('/api/v1/waiter/chat', {
            message: input.message,
            menu,
            cart: input.cart || [],
            history: input.history || [],
            table_name: input.table_name || null,
        });
    },

    async waiterUpsell(input: {
        cart: Array<{ ma_mon: number; ten_mon?: string; so_luong?: number; gia?: number }>;
        max_items?: number;
    }) {
        const rawDishes = await menuModel.listDishes();
        const menu = normalizeMenuDishes(rawDishes);

        return postToAiService('/api/v1/waiter/upsell', {
            menu,
            cart: input.cart || [],
            max_items: input.max_items || 3,
        });
    },

    async copilotAnalyze(input: { question: string; role?: 'admin' | 'manager' }) {
        const [rawDishes, rawOrders, rawTables] = await Promise.all([
            menuModel.listDishes(),
            orderModel.listAll(),
            tableModel.list(),
        ]);

        const menu = normalizeMenuDishes(rawDishes);
        const orders = (rawOrders || []).map((o: any) => ({
            ma_don: Number(o.ma_don),
            ma_ban: o.ma_ban ? Number(o.ma_ban) : null,
            tong_tien: Number(o.tong_tien || 0),
            trang_thai: String(o.trang_thai || ''),
            thoi_gian_tao: o.thoi_gian_tao || null,
            items: Array.isArray(o.chitietdonhang)
                ? o.chitietdonhang.map((it: any) => ({
                      ma_mon: Number(it.ma_mon),
                      ten_mon: it.monan?.ten_mon || null,
                      so_luong: Number(it.so_luong || 1),
                      don_gia: Number(it.don_gia || 0),
                  }))
                : [],
        }));

        const tables = (rawTables || []).map((t: any) => ({
            ma_ban: Number(t.ma_ban),
            ten_ban: String(t.ten_ban || `Bàn ${t.ma_ban}`),
            trang_thai: String(t.trang_thai || ''),
        }));

        return postToAiService('/api/v1/copilot/analyze', {
            question: input.question,
            orders,
            menu,
            tables,
            role: input.role || 'manager',
        });
    },
};
