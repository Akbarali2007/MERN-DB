import mongoose from "mongoose";
import Product from "../models/Product.js";

const escapeRegex = (str = "") => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Helper: req.files (images / image fields) ya req.body se clean URLs nikalne ke liye
const extractUploadedImages = (req) => {
    const urls = [];

    if (Array.isArray(req.files)) {
        for (const file of req.files) {
            if (file?.path) urls.push(file.path);
        }
    } else if (req.files && typeof req.files === "object") {
        const fromImagesField = Array.isArray(req.files.images) ? req.files.images : [];
        const fromImageField = Array.isArray(req.files.image) ? req.files.image : [];
        for (const file of [...fromImagesField, ...fromImageField]) {
            if (file?.path) urls.push(file.path);
        }
    } else if (req.file?.path) {
        urls.push(req.file.path);
    }

    if (urls.length === 0) {
        if (Array.isArray(req.body?.images)) {
            urls.push(...req.body.images.filter(Boolean));
        } else if (typeof req.body?.images === "string" && req.body.images.trim() !== "") {
            try {
                const parsed = JSON.parse(req.body.images);
                if (Array.isArray(parsed)) urls.push(...parsed.filter(Boolean));
            } catch {
                urls.push(req.body.images.trim());
            }
        } else if (typeof req.body?.image === "string" && req.body.image.trim() !== "") {
            urls.push(req.body.image.trim());
        }
    }

    return urls;
};

// ==================== CREATE PRODUCT (MIN 1, MAX 4 IMAGES) ====================
export const createProduct = async (req, res, next) => {
    try {
        const { title, description, price, category, stock } = req.body;
        const uploadedImages = extractUploadedImages(req);

        if (uploadedImages.length < 1) {
            return res.status(400).json({
                status: false,
                message: "Kam se kam 1 product image upload karna zaroori hai!",
            });
        }

        if (uploadedImages.length > 4) {
            return res.status(400).json({
                status: false,
                message: "Maximum 4 product images allow hain!",
            });
        }

        const productData = {
            title,
            description,
            price,
            category,
            stock,
            image: uploadedImages[0],
            images: uploadedImages,
        };

        const product = await Product.create(productData);

        return res.status(201).json({
            status: true,
            message: "Product created successfully!",
            product,
        });
    } catch (error) {
        return next(error);
    }
};

// ==================== GET ALL PRODUCTS ====================
export const getProducts = async (req, res, next) => {
    try {
        const { search, category } = req.query;
        const filter = {};

        if (search && search.trim() !== "") {
            filter.title = { $regex: escapeRegex(search.trim()), $options: "i" };
        }

        if (category && category.trim() !== "") {
            filter.category = category.trim();
        }

        const products = await Product.find(filter).sort({ createdAt: -1 });

        return res.status(200).json({
            status: true,
            count: products.length,
            products,
        });
    } catch (error) {
        return next(error);
    }
};

// ==================== GET SINGLE PRODUCT BY ID ====================
export const getProductById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: false,
                message: "Invalid product ID!",
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                status: false,
                message: "Product nahi mila!",
            });
        }

        return res.status(200).json({
            status: true,
            product,
        });
    } catch (error) {
        return next(error);
    }
};

// ==================== UPDATE PRODUCT ====================
export const updateProduct = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: false,
                message: "Invalid product ID!",
            });
        }

        const allowedFields = ["title", "description", "price", "category", "stock"];
        const updateData = {};

        for (const key of allowedFields) {
            if (req.body[key] !== undefined) {
                updateData[key] = req.body[key];
            }
        }

        const uploadedImages = extractUploadedImages(req);
        if (uploadedImages.length > 0) {
            if (uploadedImages.length > 4) {
                return res.status(400).json({
                    status: false,
                    message: "Maximum 4 product images allow hain!",
                });
            }
            updateData.image = uploadedImages[0];
            updateData.images = uploadedImages;
        }

        const product = await Product.findByIdAndUpdate(
            id,
            updateData,
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({
                status: false,
                message: "Product nahi mila!",
            });
        }

        return res.status(200).json({
            status: true,
            message: "Product updated successfully!",
            product,
        });
    } catch (error) {
        return next(error);
    }
};

// ==================== DELETE PRODUCT ====================
export const deleteProduct = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: false,
                message: "Invalid product ID!",
            });
        }

        const deleted = await Product.findByIdAndDelete(id);

        if (!deleted) {
            return res.status(404).json({
                status: false,
                message: "Product nahi mila!",
            });
        }

        return res.status(200).json({
            status: true,
            message: "Product deleted successfully!",
        });
    } catch (error) {
        return next(error);
    }
};