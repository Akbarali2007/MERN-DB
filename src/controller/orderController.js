import mongoose from "mongoose";
import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import Address from "../models/Address.js";

const ALLOWED_PAYMENT_METHODS = ["COD", "Card", "Online"];
const ALLOWED_STATUSES = [
  "Placed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const resolveAuthUserId = (req) =>
  req.user?._id || req.user?.id || req.body?.userId || req.body?.user;

const mapToSchemaStatus = (rawStatus) => {
  const s = String(rawStatus || "").trim().toLowerCase();
  if (s === "pending" || s === "placed") return "Placed";
  if (
    s === "in progress" ||
    s === "in_progress" ||
    s === "processing" ||
    s === "confirmed" ||
    s === "accepted"
  ) {
    return "Processing";
  }
  if (s === "shipped" || s === "dispatched" || s === "out_for_delivery") {
    return "Shipped";
  }
  if (s === "delivered" || s === "completed") return "Delivered";
  if (s === "cancelled" || s === "canceled" || s === "rejected") {
    return "Cancelled";
  }
  return String(rawStatus || "").trim();
};

export const placeOrder = async (req, res) => {
  const deductedItems = [];

  try {
    const resolvedUserId = resolveAuthUserId(req);
    let { address, addressId, paymentMethod } = req.body || {};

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
      !address &&
      addressId &&
      mongoose.Types.ObjectId.isValid(String(addressId))
    ) {
      const savedAddr = await Address.findById(addressId);
      if (savedAddr) {
        address = {
          fullName: savedAddr.fullName,
          phone: savedAddr.phone,
          addressLine: savedAddr.addressLine,
          city: savedAddr.city,
          state: savedAddr.state,
          pincode: savedAddr.pincode,
        };
      }
    }

    if (
      !address ||
      !String(address.addressLine || "").trim() ||
      !String(address.city || "").trim()
    ) {
      return res.status(400).json({
        status: false,
        message: "Shipping address (addressLine aur city) zaroori hai!",
      });
    }

    const cart = await Cart.findOne({ userId: resolvedUserId }).populate(
      "items.productId"
    );

    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Cart is Empty",
      });
    }

    const validItems = cart.items.filter((item) => item?.productId);
    if (validItems.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Cart mein koi valid product nahi mila!",
      });
    }

    const orderItems = [];
    let totalAmount = 0;

    for (const item of validItems) {
      const prod = item.productId;
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = Math.max(0, Number(prod.price) || 0);

      if (typeof prod.stock === "number") {
        const updatedProd = await Product.findOneAndUpdate(
          { _id: prod._id, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          { new: true }
        );

        if (!updatedProd) {
          for (const done of deductedItems) {
            await Product.findByIdAndUpdate(done.productId, {
              $inc: { stock: done.quantity },
            });
          }

          return res.status(400).json({
            status: false,
            message: `"${prod.title || "Product"}" ka stock kafi nahi hai (Available: ${prod.stock}).`,
          });
        }

        deductedItems.push({ productId: prod._id, quantity: qty });
      }

      const primaryImg =
        prod.image ||
        (Array.isArray(prod.images) && prod.images.length > 0
          ? typeof prod.images[0] === "string"
            ? prod.images[0]
            : prod.images[0]?.url || ""
          : "") ||
        "";

      orderItems.push({
        productId: prod._id,
        title: prod.title || "",
        image: primaryImg,
        quantity: qty,
        price: unitPrice,
      });

      totalAmount += unitPrice * qty;
    }

    const normalizedPayment = ALLOWED_PAYMENT_METHODS.includes(paymentMethod)
      ? paymentMethod
      : "COD";

    const order = await Order.create({
      userId: resolvedUserId,
      items: orderItems,
      address: {
        fullName: String(address.fullName || "").trim(),
        phone: String(address.phone || "").trim(),
        addressLine: String(address.addressLine || "").trim(),
        city: String(address.city || "").trim(),
        state: String(address.state || "").trim(),
        pincode: String(address.pincode || "").trim(),
      },
      totalAmount,
      paymentMethod: normalizedPayment,
      status: "Placed",
    });

    await Cart.findOneAndUpdate(
      { userId: resolvedUserId },
      { $set: { items: [] } }
    );

    return res.status(201).json({
      status: true,
      message: "Order placed successfully",
      orderId: order._id,
      order,
    });
  } catch (error) {
    for (const done of deductedItems) {
      await Product.findByIdAndUpdate(done.productId, {
        $inc: { stock: done.quantity },
      });
    }

    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({
        status: false,
        message: error.message || "Invalid order data",
      });
    }

    return res.status(500).json({
      status: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

export const getUserOrders = async (req, res) => {
  try {
    const targetUserId =
      req.params?.userId || req.user?._id || req.user?.id || "";
    const requesterId = String(req.user?._id || req.user?.id || "");
    const requesterRole = String(req.user?.role || "").toLowerCase();

    if (!targetUserId || !mongoose.Types.ObjectId.isValid(String(targetUserId))) {
      return res.status(400).json({
        status: false,
        message: "Valid userId zaroori hai!",
      });
    }

    if (requesterRole !== "admin" && requesterId !== String(targetUserId)) {
      return res.status(403).json({
        status: false,
        message: "Aap sirf apne orders dekh sakte hain!",
      });
    }

    const orders = await Order.find({ userId: targetUserId }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      status: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: "Error fetching orders",
      error: error.message,
    });
  }
};

// Admin: Fetch all orders
export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find({})
      .populate("userId", "name email phone")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      status: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: "Error fetching all orders",
      error: error.message,
    });
  }
};

// Admin: Accept / Confirm / Update Order Status
export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, trackingNumber, adminNote } = req.body || {};

    if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
      return res.status(400).json({
        status: false,
        message: "Valid order ID zaroori hai!",
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        status: false,
        message: "Order nahi mila!",
      });
    }

    const prevStatus = String(order.status || "Placed");
    const nextStatus = status ? mapToSchemaStatus(status) : prevStatus;

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status "${nextStatus}". Allowed: ${ALLOWED_STATUSES.join(", ")}`,
      });
    }

    const wasCancelled = prevStatus.toLowerCase() === "cancelled";
    const willBeCancelled = nextStatus.toLowerCase() === "cancelled";

    if (!wasCancelled && willBeCancelled && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (item?.productId && item?.quantity) {
          await Product.findByIdAndUpdate(item.productId, {
            $inc: { stock: Number(item.quantity) || 0 },
          });
        }
      }
    } else if (wasCancelled && !willBeCancelled && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (item?.productId && item?.quantity) {
          await Product.findOneAndUpdate(
            {
              _id: item.productId,
              stock: { $gte: Number(item.quantity) || 1 },
            },
            { $inc: { stock: -(Number(item.quantity) || 1) } }
          );
        }
      }
    }

    order.status = nextStatus;
    if (trackingNumber !== undefined) {
      order.trackingNumber = String(trackingNumber).trim();
    }
    if (adminNote !== undefined) {
      order.adminNote = String(adminNote).trim();
    }

    await order.save();
    await order.populate("userId", "name email phone");

    return res.status(200).json({
      status: true,
      message: "Order status updated successfully",
      order,
    });
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({
        status: false,
        message: error.message || "Invalid order status",
        error: error.message,
      });
    }

    return res.status(500).json({
      status: false,
      message: "Error updating order status",
      error: error.message,
    });
  }
};

// Admin: Delete Order
export const deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
      return res.status(400).json({
        status: false,
        message: "Valid order ID zaroori hai!",
      });
    }

    const deleted = await Order.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        status: false,
        message: "Order nahi mila!",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Order deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: "Error deleting order",
      error: error.message,
    });
  }
};