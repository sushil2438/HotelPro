import { Router } from 'express';
import {
  getAllUsers,
  getUserById,
  updateUserAccountStatus,
} from '../controllers/userController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.patch('/:id/status', updateUserAccountStatus);

export default router;
