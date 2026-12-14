import express from "express";
import {
  placeOrder,
  getUserOrders,
  getAllOrders,
  updateOrderStatus,
  deleteOrder,
} from "../controller/orderController.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";
import { readLimiter, writeLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.get("/", readLimiter, verifyToken, verifyAdmin, getAllOrders);
router.post("/place", writeLimiter, verifyToken, placeOrder);
router.put("/:id/status", writeLimiter, verifyToken, verifyAdmin, updateOrderStatus);
router.delete("/:id", writeLimiter, verifyToken, verifyAdmin, deleteOrder);
router.get("/:userId", readLimiter, verifyToken, getUserOrders);

export default router;