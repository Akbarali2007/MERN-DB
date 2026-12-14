import { Router } from 'express';
import {
  getWishlist,
  toggleWishlist,
  addToWishlist,
  removeFromWishlist,
} from '../controller/wishlistController.js';

const router = Router();

router.post('/toggle', toggleWishlist);
router.post('/add', addToWishlist);
router.post('/remove', removeFromWishlist);
router.get('/:userId', getWishlist);

export default router;