import User from "../models/User.js";
import PendingSignup from "../models/PendingSignup.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  normalizeEmail,
  isValidEmailFormat,
  isDisposableEmail,
  domainHasMailServer,
  generateOtpCode,
  hashOtp,
} from "../utils/emailValidation.js";
import { sendVerificationOtpEmail } from "../utils/sendEmail.js";

const OTP_TTL_MS = 60 * 1000; // 1 minute

function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "strict",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function getClearCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "strict",
    path: "/",
  };
}

function attachAuthCookie(res, user) {
  const token = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET_KEY,
    { expiresIn: process.env.JWT_EXPIRE || "7d" }
  );

  res.cookie("token", token, getCookieOptions());
}

function clearAuthCookie(res) {
  res.clearCookie("token", getClearCookieOptions());
}

// ==================== 1. SIGNUP CONTROLLER (Saved in PendingSignup until OTP verified) ====================
export const signupUser = async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = normalizeEmail(req.body?.email);
    const phone = req.body?.phone ? String(req.body.phone).trim() : undefined;
    const password = String(req.body?.password || "");
    const role = req.body?.role;

    if (!name || !email || !password) {
      return res.status(400).json({
        status: false,
        message: "Name, email, and password are required.",
      });
    }

    if (role === "admin") {
      return res.status(403).json({
        status: false,
        message: "You cannot register as an admin through signup.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        status: false,
        message: "Password must be at least 8 characters long.",
      });
    }

    if (!isValidEmailFormat(email) || isDisposableEmail(email)) {
      return res.status(400).json({
        status: false,
        message: "Please enter a valid, non-disposable email address.",
      });
    }

    const hasMx = await domainHasMailServer(email);
    if (!hasMx) {
      return res.status(400).json({
        status: false,
        message:
          "No active mail server was found for this email domain. Please enter a valid email address.",
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        status: false,
        message: "An account with this email already exists.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const otp = generateOtpCode();
    const otpHash = hashOtp(otp);
    const otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);

    const pendingRecord = await PendingSignup.findOneAndUpdate(
      { email },
      {
        name,
        email,
        phone,
        password: hashedPassword,
        role: "user",
        otpHash,
        otpExpiresAt,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    try {
      await sendVerificationOtpEmail({ to: email, name, otp });
    } catch {
      await PendingSignup.deleteOne({ _id: pendingRecord._id });
      return res.status(400).json({
        status: false,
        message:
          "Unable to deliver the verification code to this email address. Please enter a valid, active email.",
      });
    }

    return res.status(201).json({
      status: true,
      requiresEmailVerification: true,
      message:
        "A 6-digit verification OTP (valid for 1 minute) has been sent to your email. Your account will be saved after OTP verification.",
      data: {
        email: pendingRecord.email,
        name: pendingRecord.name,
        role: pendingRecord.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 1B. VERIFY EMAIL OTP CONTROLLER (Saves user in User collection) ====================
export const verifyEmailOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();

    if (!email || !otp) {
      return res.status(400).json({
        status: false,
        message: "Email and OTP code are both required.",
      });
    }

    const alreadyVerifiedUser = await User.findOne({ email }).select("-password");
    if (alreadyVerifiedUser) {
      attachAuthCookie(res, alreadyVerifiedUser);
      return res.status(200).json({
        status: true,
        message: "This email address has already been verified.",
        data: {
          id: alreadyVerifiedUser._id,
          name: alreadyVerifiedUser.name,
          email: alreadyVerifiedUser.email,
          role: alreadyVerifiedUser.role,
          isEmailVerified: true,
        },
      });
    }

    const pending = await PendingSignup.findOne({ email });
    if (!pending) {
      return res.status(404).json({
        status: false,
        message:
          "No pending signup found or the request has expired. Please sign up again.",
      });
    }

    if (!pending.otpExpiresAt || new Date() > new Date(pending.otpExpiresAt)) {
      await PendingSignup.deleteOne({ _id: pending._id });
      return res.status(400).json({
        status: false,
        message:
          "OTP has expired (1-minute limit). Please sign up again to request a new code.",
      });
    }

    if (hashOtp(otp) !== pending.otpHash) {
      return res.status(400).json({
        status: false,
        message: "Invalid OTP code. Please try again.",
      });
    }

    const createdUser = await User.create({
      name: pending.name,
      email: pending.email,
      phone: pending.phone,
      password: pending.password,
      role: "user",
      isEmailVerified: true,
    });

    await PendingSignup.deleteOne({ _id: pending._id });

    attachAuthCookie(res, createdUser);

    return res.status(201).json({
      status: true,
      message: "Email verified successfully. Your account has been created.",
      data: {
        id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        isEmailVerified: createdUser.isEmailVerified,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        status: false,
        message: "An account with this email already exists.",
      });
    }
    next(error);
  }
};

// ==================== 1C. RESEND EMAIL OTP CONTROLLER ====================
export const resendVerificationOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({
        status: false,
        message: "Email address is required.",
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        status: false,
        message: "This account is already verified and registered.",
      });
    }

    const pending = await PendingSignup.findOne({ email });
    if (!pending) {
      return res.status(404).json({
        status: false,
        message: "No pending signup found for this email. Please sign up again.",
      });
    }

    const otp = generateOtpCode();
    pending.otpHash = hashOtp(otp);
    pending.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    await pending.save();

    await sendVerificationOtpEmail({
      to: pending.email,
      name: pending.name,
      otp,
    });

    return res.status(200).json({
      status: true,
      message: "A new verification OTP (valid for 1 minute) has been sent to your email.",
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 2. LOGIN CONTROLLER ====================
export const loginUser = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");

    const user = await User.findOne({ email });
    if (!user) {
      const pending = await PendingSignup.findOne({ email });
      if (pending) {
        return res.status(403).json({
          status: false,
          requiresEmailVerification: true,
          message:
            "Your email has not been verified yet. Please verify your OTP to complete registration.",
        });
      }

      return res.status(400).json({
        status: false,
        message: "Invalid email or password.",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        status: false,
        message: "Invalid email or password.",
      });
    }

    attachAuthCookie(res, user);

    res.status(200).json({
      status: true,
      message: "Login successful.",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 3. LOGOUT CONTROLLER ====================
export const logoutUser = async (req, res, next) => {
  try {
    clearAuthCookie(res);

    res.status(200).json({
      status: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 4. GET CURRENT LOGGED-IN USER (ME) ====================
export const getMe = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const user = userId ? await User.findById(userId).select("-password") : null;

    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        status: false,
        message: "Session expired or user no longer exists.",
      });
    }

    res.status(200).json({
      status: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 5. UPDATE CURRENT USER PROFILE ====================
export const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return res.status(401).json({
        status: false,
        message: "Unauthorized. Please log in again.",
      });
    }

    const { name, fullName, email, phone, address } = req.body;
    const user = await User.findById(userId);

    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        status: false,
        message: "User not found. Please log in again.",
      });
    }

    const nextName = (name ?? fullName)?.trim();
    if (nextName) {
      user.name = nextName;
    }

    if (email && normalizeEmail(email) !== normalizeEmail(user.email)) {
      const normalizedEmail = normalizeEmail(email);
      if (
        !isValidEmailFormat(normalizedEmail) ||
        isDisposableEmail(normalizedEmail)
      ) {
        return res.status(400).json({
          status: false,
          message: "Please enter a valid, non-disposable email address.",
        });
      }

      const emailInUse = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      });

      if (emailInUse) {
        return res.status(400).json({
          status: false,
          message: "This email is already associated with another account.",
        });
      }

      user.email = normalizedEmail;
    }

    if (phone !== undefined) {
      user.phone = String(phone).trim();
    }

    if (address !== undefined) {
      user.address = typeof address === "string" ? address.trim() : address;
    }

    await user.save();

    const updatedUser = await User.findById(user._id).select("-password");

    res.status(200).json({
      status: true,
      message: "Profile updated successfully.",
      data: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 6. UPDATE PASSWORD (LOGGED-IN USER) ====================
export const updatePassword = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return res.status(401).json({
        status: false,
        message: "Unauthorized. Please log in again.",
      });
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        status: false,
        message: "Current password and new password are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        status: false,
        message: "New password must be at least 8 characters long.",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        status: false,
        message: "User not found. Please log in again.",
      });
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        status: false,
        message: "Current password is incorrect.",
      });
    }

    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      return res.status(400).json({
        status: false,
        message: "New password must be different from your current password.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.status(200).json({
      status: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 7A. FORGOT PASSWORD (CHECK EMAIL) ====================
export const forgotPassword = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!email) {
      return res.status(400).json({
        status: false,
        message: "Email address is required.",
      });
    }

    if (!isValidEmailFormat(email) || isDisposableEmail(email)) {
      return res.status(400).json({
        status: false,
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: false,
        message: "No account found with this email address.",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Email verified. You can now enter your new password.",
      data: { email: user.email },
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 7B. PREPARE NEW PASSWORD & SEND 1-MIN OTP ====================
export const requestPasswordResetOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const newPassword = String(req.body?.newPassword || "");

    if (!email || !newPassword) {
      return res.status(400).json({
        status: false,
        message: "Email and new password are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        status: false,
        message: "New password must be at least 8 characters long.",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: false,
        message: "No account found with this email address.",
      });
    }

    const isSameAsCurrent = await bcrypt.compare(newPassword, user.password);
    if (isSameAsCurrent) {
      return res.status(400).json({
        status: false,
        message: "New password must be different from your current password.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedNewPassword = await bcrypt.hash(newPassword, salt);

    const otp = generateOtpCode();
    user.pendingResetPasswordHash = hashedNewPassword;
    user.resetOtpHash = hashOtp(otp);
    user.resetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    try {
      await sendVerificationOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        purpose: "password_reset",
      });
    } catch {
      user.pendingResetPasswordHash = null;
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      await user.save();

      return res.status(500).json({
        status: false,
        message: "Failed to send verification OTP email. Please try again.",
      });
    }

    return res.status(200).json({
      status: true,
      message:
        "A 6-digit OTP (valid for 1 minute) has been sent to your email. Your password will update after OTP verification.",
    });
  } catch (error) {
    next(error);
  }
};

// ==================== 8. VERIFY OTP & SAVE NEW PASSWORD IN DB ====================
export const verifyResetPasswordOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();

    if (!email || !otp) {
      return res.status(400).json({
        status: false,
        message: "Email and 6-digit OTP code are required.",
      });
    }

    const user = await User.findOne({ email });
    if (
      !user ||
      !user.pendingResetPasswordHash ||
      !user.resetOtpHash ||
      !user.resetOtpExpiresAt
    ) {
      return res.status(400).json({
        status: false,
        message:
          "No pending password reset request found. Please enter your new password again.",
      });
    }

    if (new Date() > new Date(user.resetOtpExpiresAt)) {
      user.pendingResetPasswordHash = null;
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      await user.save();

      return res.status(400).json({
        status: false,
        message:
          "OTP has expired (1-minute limit). Your previous password remains unchanged.",
      });
    }

    if (hashOtp(otp) !== user.resetOtpHash) {
      return res.status(400).json({
        status: false,
        message: "Invalid OTP code. Your previous password remains unchanged.",
      });
    }

    user.password = user.pendingResetPasswordHash;
    user.pendingResetPasswordHash = null;
    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    await user.save();

    return res.status(200).json({
      status: true,
      message: "OTP verified and password updated successfully. You can now sign in.",
    });
  } catch (error) {
    next(error);
  }
};