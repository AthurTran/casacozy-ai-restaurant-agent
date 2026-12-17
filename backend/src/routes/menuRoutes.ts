import { Router } from 'express';
import { menuController } from '../controllers/menuController';
import { checkRole, verifyToken } from '../middlewares/authMiddleware';

const router = Router();
router.get('/', menuController.getMenu);
router.get('/categories', menuController.listCategories);
router.post('/categories', verifyToken, checkRole('ADMIN'), menuController.createCategory);
router.patch('/categories/:id', verifyToken, checkRole('ADMIN'), menuController.updateCategory);
router.delete('/categories/:id', verifyToken, checkRole('ADMIN'), menuController.removeCategory);

router.get('/dishes', menuController.listDishes);
router.post('/dishes', verifyToken, checkRole('ADMIN'), menuController.createDish);
router.patch('/dishes/:id', verifyToken, checkRole('ADMIN'), menuController.updateDish);
router.delete('/dishes/:id', verifyToken, checkRole('ADMIN'), menuController.removeDish);

export default router;
