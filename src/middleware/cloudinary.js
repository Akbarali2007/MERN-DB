import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import multer from "multer";
import dotenv from "dotenv";

dotenv.config();

// Cloudinary config
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Storage setup for Multer (supports jpg, png, jpeg, webp, avif)
const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    const extFromMime = (file?.mimetype || "").split("/")[1]?.toLowerCase();
    const extFromName = (file?.originalname || "").split(".").pop()?.toLowerCase();
    const rawExt = extFromMime === "jpeg" ? "jpg" : extFromMime || extFromName || "jpg";
    const allowed = ["jpg", "png", "jpeg", "webp", "avif"];
    const format = allowed.includes(rawExt) ? rawExt : "jpg";

    return {
      folder: "ecommerce-products",
      allowed_formats: allowed,
      format,
      transformation: [{ width: 800, height: 800, crop: "limit" }],
    };
  },
});

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
  },
});

export default cloudinary;