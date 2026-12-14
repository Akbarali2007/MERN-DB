import mongoose from "mongoose";
import Address from "../models/Address.js";

export const saveAddress = async (req, res) => {
  try {
    const resolvedUserId =
      req.user?._id || req.user?.id || req.body?.userId || req.body?.user;

    const { fullName, phone, addressLine, city, state, pincode, isDefault } =
      req.body || {};

    if (
      !resolvedUserId ||
      !mongoose.Types.ObjectId.isValid(String(resolvedUserId))
    ) {
      return res.status(400).json({
        status: false,
        message: "Valid userId zaroori hai!",
      });
    }

    if (
      !String(fullName || "").trim() ||
      !String(phone || "").trim() ||
      !String(addressLine || "").trim() ||
      !String(city || "").trim() ||
      !String(pincode || "").trim()
    ) {
      return res.status(400).json({
        status: false,
        message:
          "Full name, phone, address line, city aur pincode zaroori hain!",
      });
    }

    const existingCount = await Address.countDocuments({
      userId: resolvedUserId,
    });
    const shouldBeDefault = Boolean(isDefault) || existingCount === 0;

    if (shouldBeDefault) {
      await Address.updateMany(
        { userId: resolvedUserId },
        { $set: { isDefault: false } }
      );
    }

    const address = await Address.create({
      userId: resolvedUserId,
      fullName: String(fullName).trim(),
      phone: String(phone).trim(),
      addressLine: String(addressLine).trim(),
      city: String(city).trim(),
      state: String(state || "").trim(),
      pincode: String(pincode).trim(),
      isDefault: shouldBeDefault,
    });

    return res.status(201).json({
      status: true,
      message: "Address saved successfully",
      address,
    });
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({
        status: false,
        message: error.message || "Invalid address data",
      });
    }

    return res.status(500).json({
      status: false,
      message: "Error saving address",
      error: error.message,
    });
  }
};

export const getAddresses = async (req, res) => {
  try {
    const targetUserId =
      req.params?.userId || req.user?._id || req.user?.id || "";

    if (!targetUserId || !mongoose.Types.ObjectId.isValid(String(targetUserId))) {
      return res.status(400).json({
        status: false,
        message: "Invalid userId!",
      });
    }

    const addresses = await Address.find({ userId: targetUserId }).sort({
      isDefault: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      status: true,
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: "Error getting addresses",
      error: error.message,
    });
  }
};

export const updateAddress = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: false,
        message: "Invalid address ID!",
      });
    }

    const existing = await Address.findById(id);
    if (!existing) {
      return res.status(404).json({
        status: false,
        message: "Address nahi mila!",
      });
    }

    const { fullName, phone, addressLine, city, state, pincode, isDefault } =
      req.body || {};

    if (isDefault === true) {
      await Address.updateMany(
        { userId: existing.userId },
        { $set: { isDefault: false } }
      );
    }

    const updated = await Address.findByIdAndUpdate(
      id,
      {
        ...(fullName !== undefined ? { fullName: String(fullName).trim() } : {}),
        ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
        ...(addressLine !== undefined
          ? { addressLine: String(addressLine).trim() }
          : {}),
        ...(city !== undefined ? { city: String(city).trim() } : {}),
        ...(state !== undefined ? { state: String(state).trim() } : {}),
        ...(pincode !== undefined ? { pincode: String(pincode).trim() } : {}),
        ...(typeof isDefault === "boolean" ? { isDefault } : {}),
      },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      status: true,
      message: "Address updated successfully",
      address: updated,
    });
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({
        status: false,
        message: error.message || "Invalid address data",
      });
    }

    return res.status(500).json({
      status: false,
      message: "Error updating address",
      error: error.message,
    });
  }
};

export const deleteAddress = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: false,
        message: "Invalid address ID!",
      });
    }

    const deleted = await Address.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        status: false,
        message: "Address nahi mila!",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Address deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: "Error deleting address",
      error: error.message,
    });
  }
};