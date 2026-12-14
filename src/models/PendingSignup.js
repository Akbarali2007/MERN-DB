import mongoose from "mongoose";

const pendingSignupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["user"],
      default: "user",
    },
    otpHash: {
      type: String,
      required: true,
    },
    otpExpiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // TTL: expiry time ke baad MongoDB khud record hata dega
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("PendingSignup", pendingSignupSchema);