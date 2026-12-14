import { Router } from 'express';
import {
  createRoom,
  deleteRoom,
  getAllRooms,
  getAvailableRooms,
  getRoomById,
  updateRoom,
} from '../controllers/roomController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadRoomImages } from '../middleware/upload.js';

const router = Router();

router.get('/', getAllRooms);
router.get('/available', getAvailableRooms);
router.get('/:id', getRoomById);

router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  uploadRoomImages.array('images', 6),
  createRoom
);

router.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  uploadRoomImages.array('images', 6),
  updateRoom
);

router.delete('/:id', authenticate, authorize('ADMIN'), deleteRoom);

export default router;
