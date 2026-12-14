import express from 'express';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controller/categoryController.js';
import { upload } from '../middleware/cloudinary.js';
import { verifyToken, verifyAdmin } from '../middleware/auth.js';
import { readLimiter, writeLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.get('/', readLimiter, getCategories);
router.post(
  '/',
  writeLimiter,
  verifyToken,
  verifyAdmin,
  upload.single('image'),
  createCategory
);
router.put(
  '/:id',
  writeLimiter,
  verifyToken,
  verifyAdmin,
  upload.single('image'),
  updateCategory
);
router.patch(
  '/:id',
  writeLimiter,
  verifyToken,
  verifyAdmin,
  upload.single('image'),
  updateCategory
);
router.delete('/:id', writeLimiter, verifyToken, verifyAdmin, deleteCategory);

export default router;