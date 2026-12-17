import { Router } from 'express';
import { tableController } from '../controllers/tableController';
import { checkRole, verifyToken } from '../middlewares/authMiddleware';

const router = Router();
router.get('/:id', tableController.getTable);
router.get('/', tableController.list);
router.post('/', verifyToken, checkRole('MANAGER', 'ADMIN'), tableController.create);
router.patch('/:id', verifyToken, checkRole('MANAGER', 'ADMIN'), tableController.update);
router.delete('/:id', verifyToken, checkRole('MANAGER', 'ADMIN'), tableController.delete);
router.post('/:id/checkout', verifyToken, checkRole('MANAGER', 'ADMIN'), tableController.checkout);
export default router;
