import { NextFunction, Request, Response } from 'express';
import { authService } from '../services/authService';
import { AuthenticatedRequest } from '../types';
import { AppError } from '../utils/appError';

export const authController = {
    async login(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await authService.login(req.body.tai_khoan, req.body.mat_khau);
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    },

    async createHandoff(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new AppError('Thieu thong tin nguoi dung.', 401);
            const handoffToken = authService.createHandoffToken(req.user);
            res.status(200).json({ success: true, handoffToken });
        } catch (error) {
            next(error);
        }
    },

    async exchangeHandoff(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await authService.exchangeHandoffToken(req.body.handoffToken);
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    },

    async session(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new AppError('Thieu thong tin nguoi dung.', 401);
            const user = await authService.getSession(req.user);
            res.status(200).json({ success: true, user });
        } catch (error) {
            next(error);
        }
    },

    async changePassword(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            const userId = Number(req.user?.id);
            const { currentPassword, newPassword } = req.body;
            const result = await authService.changePassword(userId, currentPassword, newPassword);
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    },

    async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            const userId = Number(req.user?.id);
            const { ho_ten } = req.body;
            const result = await authService.updateProfile(userId, { ho_ten });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    },
};
