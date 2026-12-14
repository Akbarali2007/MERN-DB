import express from "express";
import { getuser, updateUser } from "../controller/userController.js"; 
import { verifyToken, verifyAdmin } from "../middleware/auth.js";

const router = express.Router();

// 1. Get All Users Route (Sirf Admin access kar sakta hai + Cookie/Token verify hoga)
router.get("/", verifyAdmin, getuser);

// 2. Update User Profile Route (Logged-in User apni profile update karega + Cookie verify hogi)
router.put("/update", verifyToken, updateUser);

export default router;