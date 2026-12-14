import express from 'express';
import {
  addToCart,
  removeItem,
  updateQuantity,
  getCart,
} from '../controller/cartController.js';
import { verifyToken } from '../middleware/auth.js';

const router = express.Router();

// ADD
router.post('/add', verifyToken, addToCart);

// DELETE
router.post('/remove', verifyToken, removeItem);

// UPDATE
router.post('/update', verifyToken, updateQuantity);

// GET (optional current user route + userId route)
router.get('/', verifyToken, getCart);
router.get('/:userId', verifyToken, getCart);

export default router;