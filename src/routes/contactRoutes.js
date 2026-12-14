import { Router } from "express";
import {
  getContactInfo,
  createContactMessage,
  getContactMessages,
  updateContactStatus,
  deleteContactMessage,
} from "../controller/contactController.js";
import {
  contactRateLimiter,
  validateContactPayload,
  requireAdminAuth,
} from "../middleware/contactMiddleware.js";

const router = Router();

// Public contact page info & form submission
router.get("/info", getContactInfo);
router.post(
  "/",
  contactRateLimiter,
  validateContactPayload,
  createContactMessage
);

// Admin endpoints
router.get("/", requireAdminAuth, getContactMessages);
router.patch("/:id/status", requireAdminAuth, updateContactStatus);
router.delete("/:id", requireAdminAuth, deleteContactMessage);

export default router;