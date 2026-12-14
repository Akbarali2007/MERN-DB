import mongoose from 'mongoose';
import Wishlist from '../models/Wishlist.js';

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

// GET /api/wishlist/:userId — Fetch populated wishlist & count
export const getWishlist = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid userId.',
      });
    }

    const wishlist = await Wishlist.findOne({ userId }).populate('products');

    if (!wishlist) {
      return res.status(200).json({
        success: true,
        count: 0,
        wishlist: {
          userId,
          products: [],
        },
      });
    }

    return res.status(200).json({
      success: true,
      count: wishlist.products.length,
      wishlist,
    });
  } catch (error) {
    console.error('Get Wishlist Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch wishlist.',
    });
  }
};

// POST /api/wishlist/toggle — Add if not present, remove if already present
export const toggleWishlist = async (req, res) => {
  try {
    const { userId, productId } = req.body;

    if (!isValidObjectId(userId) || !isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and productId are required.',
      });
    }

    let wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
      wishlist = new Wishlist({
        userId,
        products: [productId],
      });
      await wishlist.save();
      await wishlist.populate('products');

      return res.status(200).json({
        success: true,
        wishlisted: true,
        count: wishlist.products.length,
        message: 'Added to wishlist.',
        wishlist,
      });
    }

    const existingIndex = wishlist.products.findIndex(
      (id) => id.toString() === productId
    );

    let wishlisted = false;
    let message = '';

    if (existingIndex > -1) {
      wishlist.products.splice(existingIndex, 1);
      wishlisted = false;
      message = 'Removed from wishlist.';
    } else {
      wishlist.products.push(productId);
      wishlisted = true;
      message = 'Added to wishlist.';
    }

    await wishlist.save();
    await wishlist.populate('products');

    return res.status(200).json({
      success: true,
      wishlisted,
      count: wishlist.products.length,
      message,
      wishlist,
    });
  } catch (error) {
    console.error('Toggle Wishlist Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update wishlist.',
    });
  }
};

// POST /api/wishlist/add — Add product without duplicates
export const addToWishlist = async (req, res) => {
  try {
    const { userId, productId } = req.body;

    if (!isValidObjectId(userId) || !isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and productId are required.',
      });
    }

    let wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
      wishlist = new Wishlist({
        userId,
        products: [productId],
      });
    } else {
      const exists = wishlist.products.some(
        (id) => id.toString() === productId
      );
      if (!exists) {
        wishlist.products.push(productId);
      }
    }

    await wishlist.save();
    await wishlist.populate('products');

    return res.status(200).json({
      success: true,
      wishlisted: true,
      count: wishlist.products.length,
      message: 'Item added to wishlist.',
      wishlist,
    });
  } catch (error) {
    console.error('Add to Wishlist Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to add item to wishlist.',
    });
  }
};

// POST /api/wishlist/remove — Remove product from wishlist
export const removeFromWishlist = async (req, res) => {
  try {
    const { userId, productId } = req.body;

    if (!isValidObjectId(userId) || !isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and productId are required.',
      });
    }

    const wishlist = await Wishlist.findOne({ userId });
    if (!wishlist) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist not found.',
      });
    }

    wishlist.products = wishlist.products.filter(
      (id) => id.toString() !== productId
    );

    await wishlist.save();
    await wishlist.populate('products');

    return res.status(200).json({
      success: true,
      wishlisted: false,
      count: wishlist.products.length,
      message: 'Item removed from wishlist.',
      wishlist,
    });
  } catch (error) {
    console.error('Remove from Wishlist Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to remove item from wishlist.',
    });
  }
};