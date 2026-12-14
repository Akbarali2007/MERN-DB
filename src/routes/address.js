import express from "express";
import {
  saveAddress,
  getAddresses,
  updateAddress,
  deleteAddress,
} from "../controller/addressController.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.post("/add", verifyToken, saveAddress);
router.get("/:userId", verifyToken, getAddresses);
router.put("/:id", verifyToken, updateAddress);
router.delete("/:id", verifyToken, deleteAddress);

export default router;