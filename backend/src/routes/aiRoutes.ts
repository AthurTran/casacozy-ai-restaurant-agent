import { Router } from 'express';
import { aiController } from '../controllers/aiController';
import { verifyToken } from '../middlewares/authMiddleware';

const router = Router();

router.get('/health', aiController.health);
router.get('/metrics', verifyToken, aiController.metrics);
router.post('/waiter/chat', aiController.waiterChat);
router.post('/waiter/upsell', aiController.waiterUpsell);
router.post('/copilot/analyze', verifyToken, aiController.copilotAnalyze);

export default router;
