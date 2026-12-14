import express from "express";
import {
  signupUser,
  verifyEmailOtp,
  resendVerificationOtp,
  loginUser,
  logoutUser,
  getMe,
  updateProfile,
  updatePassword,
  forgotPassword,
  requestPasswordResetOtp,
  verifyResetPasswordOtp,
} from "../controller/authController.js";
import { verifyToken } from "../middleware/auth.js";
import { authLimiter, readLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

// 1. User Signup Route (Saves in PendingSignup & sends 1-min OTP)
router.post("/signup", authLimiter, signupUser);

// 1B. Verify Email OTP Route (Saves verified user in User collection)
router.post("/verify-email", authLimiter, verifyEmailOtp);

// 1C. Resend Verification OTP Route
router.post("/resend-otp", authLimiter, resendVerificationOtp);

// 2. User/Admin Login Route (Sets HTTP-only cookie)
router.post("/login", authLimiter, loginUser);

// 3. Logout Route
router.post("/logout", verifyToken, logoutUser);

// 4. Get Current Logged-in User
router.get("/me", readLimiter, verifyToken, getMe);

// 5. Update Current Logged-in User Profile
router.put("/profile", authLimiter, verifyToken, updateProfile);

// 6. Update Current Logged-in User Password (Logged-in user)
router.put("/update-password", authLimiter, verifyToken, updatePassword);

// 7A. Forgot Password Step 1 (Check registered email)
router.post("/forgot-password", authLimiter, forgotPassword);

// 7B. Forgot Password Step 2 (Hash new password temporarily & send 1-min OTP)
router.post("/request-password-otp", authLimiter, requestPasswordResetOtp);

// 8. Forgot Password Step 3 (Verify OTP & commit new password to User collection)
router.post("/verify-reset-otp", authLimiter, verifyResetPasswordOtp);

export default router;