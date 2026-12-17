import { NextFunction, Request, Response } from 'express';
import { aiService } from '../services/aiService';
import { AuthenticatedRequest, normalizeRole } from '../types';
import { AppError } from '../utils/appError';

export const aiController = {
    async health(_req: Request, res: Response, next: NextFunction) {
        try {
            const data = await aiService.health();
            res.json({ success: true, data });
        } catch (error) {
            next(error);
        }
    },

    async metrics(_req: Request, res: Response, next: NextFunction) {
        try {
            const data = await aiService.metrics();
            res.json(data);
        } catch (error) {
            next(error);
        }
    },

    async waiterChat(req: Request, res: Response, next: NextFunction) {
        try {
            const { message, cart, history, table_name } = req.body || {};
            if (!message || typeof message !== 'string' || !message.trim()) {
                throw new AppError('Vui lòng nhập nội dung câu hỏi cho Trợ lý AI.', 400);
            }
            const data = await aiService.waiterChat({
                message: message.trim(),
                cart: Array.isArray(cart) ? cart : [],
                history: Array.isArray(history) ? history : [],
                table_name: typeof table_name === 'string' ? table_name : undefined,
            });
            res.json({ success: true, data });
        } catch (error) {
            next(error);
        }
    },

    async waiterUpsell(req: Request, res: Response, next: NextFunction) {
        try {
            const { cart, max_items } = req.body || {};
            const data = await aiService.waiterUpsell({
                cart: Array.isArray(cart) ? cart : [],
                max_items: typeof max_items === 'number' ? max_items : 3,
            });
            res.json({ success: true, data });
        } catch (error) {
            next(error);
        }
    },

    async copilotAnalyze(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            const { question } = req.body || {};
            if (!question || typeof question !== 'string' || !question.trim()) {
                throw new AppError('Vui lòng nhập câu hỏi phân tích kinh doanh.', 400);
            }
            const normalized = normalizeRole(req.user?.role);
            const role = normalized === 'ADMIN' ? 'admin' : 'manager';
            const data = await aiService.copilotAnalyze({
                question: question.trim(),
                role,
            });
            res.json({ success: true, data });
        } catch (error) {
            next(error);
        }
    },
};
