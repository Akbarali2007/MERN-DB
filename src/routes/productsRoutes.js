import express from "express";
import {
    createProduct,
    getProducts,
    getProductById,
    updateProduct,
    deleteProduct
} from "../controller/productController.js";
import { verifyAdmin } from "../middleware/auth.js";
import { upload } from "../middleware/cloudinary.js";
import { readLimiter, writeLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

const uploadProductImages = upload.fields([
    { name: "images", maxCount: 4 },
    { name: "image", maxCount: 4 },
]);

// 1. Get all products (Public) -> GET /api/products
router.get('/', readLimiter, getProducts);

// 2. Get single product by ID (Public) -> GET /api/products/:id
router.get('/:id', readLimiter, getProductById);

// 3. Create product (Admin only, min 1 - max 4 images) -> POST /api/products
router.post('/', writeLimiter, verifyAdmin, uploadProductImages, createProduct);

// 4. Update product (Admin only, up to 4 images) -> PUT /api/products/:id
router.put('/:id', writeLimiter, verifyAdmin, uploadProductImages, updateProduct);

// 5. Delete product (Admin only) -> DELETE /api/products/:id
router.delete('/:id', writeLimiter, verifyAdmin, deleteProduct);

export default router;