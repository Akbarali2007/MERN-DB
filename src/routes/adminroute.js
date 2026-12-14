import express from "express";
import { 
    updateAdminPassword, 
    getAdminProfile, 
    getDashboardStats 
} from "../controller/adminController.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js"; // Aapki auth.js ke sahi exports

const router = express.Router();

// 1. Admin Profile Get karne ke liye (Sirf logged-in admin)
router.get("/profile", verifyToken, verifyAdmin, getAdminProfile);

// 2. Admin Password Update karne ke liye
router.put("/update-password", verifyToken, verifyAdmin, updateAdminPassword);

// 3. Dashboard Analytics / Stats fetch karne ke liye
router.get("/dashboard-stats", verifyToken, verifyAdmin, getDashboardStats);

export default router;