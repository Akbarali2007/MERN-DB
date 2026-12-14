import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { connectDB } from "./config/db.js";
import { initAdmin } from "./utils/initAdmin.js";

// Routes Import
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productsRoutes.js";
import cartRoutes from "./routes/cart.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import addressRoutes from "./routes/address.js";
import orderRoutes from "./routes/order.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminroute.js";
import contactRoutes from "./routes/contactRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";

export const app = express();

app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error("Not allowed by CORS");
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

let adminInitPromise = null;

app.use(async (req, res, next) => {
  try {
    await connectDB();
    if (!adminInitPromise && typeof initAdmin === "function") {
      adminInitPromise = initAdmin().catch((err) => {
        adminInitPromise = null;
        console.error("initAdmin failed:", err?.message || err);
      });
    }
    if (adminInitPromise) {
      await adminInitPromise;
    }
    return next();
  } catch (err) {
    return next(err);
  }
});

app.use("/api", apiLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contact", contactRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    status: true,
    message: "E-commerce API is running successfully!",
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    status: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || "Internal Server Error";
  res.status(statusCode).json({
    success: false,
    status: false,
    message,
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  });
});
export default app;