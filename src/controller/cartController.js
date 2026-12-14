import mongoose from 'mongoose';
import Cart from '../models/Cart.js';

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

// POST /api/cart/add
export const addToCart = async (req, res) => {
  try {
    const { userId, productId, quantity = 1 } = req.body;
    const parsedQty = Number(quantity);

    if (!isValidObjectId(userId) || !isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and productId are required.',
      });
    }

    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a positive integer.',
      });
    }

    let cart = await Cart.findOne({ userId });

    if (!cart) {
      cart = new Cart({
        userId,
        items: [{ productId, quantity: parsedQty }],
      });
    } else {
      const existingItem = cart.items.find(
        (item) => item.productId.toString() === productId
      );

      if (existingItem) {
        existingItem.quantity += parsedQty;
      } else {
        cart.items.push({ productId, quantity: parsedQty });
      }
    }

    await cart.save();
    await cart.populate('items.productId');

    return res.status(200).json({
      success: true,
      message: 'Item added to cart successfully.',
      cart,
    });
  } catch (error) {
    console.error('Add to Cart Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to add item to cart.',
    });
  }
};

// POST /api/cart/remove
export const removeItem = async (req, res) => {
  try {
    const { userId, productId } = req.body;

    if (!isValidObjectId(userId) || !isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and productId are required.',
      });
    }

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found.',
      });
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      (item) => item.productId.toString() !== productId
    );

    if (cart.items.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart.',
      });
    }

    await cart.save();
    await cart.populate('items.productId');

    return res.status(200).json({
      success: true,
      message: 'Item removed from cart.',
      cart,
    });
  } catch (error) {
    console.error('Remove Cart Item Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to remove item from cart.',
    });
  }
};

// POST /api/cart/update
export const updateQuantity = async (req, res) => {
  try {
    const { userId, productId, quantity } = req.body;
    const parsedQty = Number(quantity);

    if (!isValidObjectId(userId) || !isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and productId are required.',
      });
    }

    if (!Number.isInteger(parsedQty)) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be an integer.',
      });
    }

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found.',
      });
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.productId.toString() === productId
    );

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart.',
      });
    }

    if (parsedQty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = parsedQty;
    }

    await cart.save();
    await cart.populate('items.productId');

    return res.status(200).json({
      success: true,
      message:
        parsedQty <= 0
          ? 'Item removed from cart as quantity was set to 0.'
          : 'Item quantity updated.',
      cart,
    });
  } catch (error) {
    console.error('Update Cart Quantity Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update item quantity.',
    });
  }
};

// GET /api/cart/:userId
export const getCart = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid userId.',
      });
    }

    const cart = await Cart.findOne({ userId }).populate('items.productId');

    if (!cart) {
      return res.status(200).json({
        success: true,
        cart: {
          userId,
          items: [],
        },
      });
    }

    return res.status(200).json({
      success: true,
      cart,
    });
  } catch (error) {
    console.error('Get Cart Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch cart.',
    });
  }
};