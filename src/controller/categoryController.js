import Category from '../models/Category.js';
import Product from '../models/Product.js';
import cloudinary from '../middleware/cloudinary.js';

function createSlug(input = '') {
  return String(input)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

// @desc    Get all categories
// @route   GET /api/categories
// @access  Public
export const getCategories = async (req, res) => {
  try {
    const { activeOnly, audience, search } = req.query;
    const filter = {};

    if (activeOnly === 'true') {
      filter.isActive = true;
    }

    if (audience && String(audience).trim() !== '' && audience !== 'All') {
      filter.audience = String(audience).trim();
    }

    if (search && String(search).trim() !== '') {
      const q = String(search).trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { slug: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
      ];
    }

    const categories = await Category.find(filter).sort({ createdAt: -1 }).lean();
    const products = await Product.find({}, 'category').lean();
    const countMap = new Map();

    for (const p of products) {
      const rawCat =
        typeof p?.category === 'object' && p?.category !== null
          ? p.category.name || p.category.title || ''
          : p?.category || '';
      const key = String(rawCat).trim().toLowerCase();
      if (key) {
        countMap.set(key, (countMap.get(key) || 0) + 1);
      }
    }

    const enriched = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(String(cat.name || '').trim().toLowerCase()) || 0,
    }));

    return res.status(200).json({
      success: true,
      categories: enriched,
    });
  } catch (error) {
    console.error('getCategories error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load categories.',
    });
  }
};

// @desc    Create a new category (with Cloudinary image via multer-storage-cloudinary)
// @route   POST /api/categories
// @access  Private / Admin
export const createCategory = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    if (!rawName) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required.',
      });
    }

    const slug = createSlug(req.body?.slug || rawName);
    if (!slug) {
      return res.status(400).json({
        success: false,
        message: 'Valid category slug could not be generated.',
      });
    }

    const existing = await Category.findOne({
      $or: [
        { slug },
        {
          name: {
            $regex: `^${rawName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
            $options: 'i',
          },
        },
      ],
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Category "${rawName}" already exists.`,
      });
    }

    const allowedAudiences = ['All', 'Women', 'Men', 'Kids', 'Unisex'];
    const requestedAudience = String(req.body?.audience || 'All').trim();
    const audience = allowedAudiences.includes(requestedAudience)
      ? requestedAudience
      : 'All';

    let imageUrl = String(req.body?.image || '').trim();
    let imagePublicId = '';

    if (req.file) {
      imageUrl = req.file.path || req.file.secure_url || imageUrl;
      imagePublicId = req.file.filename || req.file.public_id || '';
    }

    const isActive =
      typeof req.body?.isActive === 'boolean'
        ? req.body.isActive
        : String(req.body?.isActive ?? 'true').toLowerCase() !== 'false';

    const category = await Category.create({
      name: rawName,
      slug,
      audience,
      description: String(req.body?.description || '').trim(),
      image: imageUrl,
      imagePublicId,
      isActive,
    });

    return res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      category,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Category with this name or slug already exists.',
      });
    }
    console.error('createCategory error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Failed to create category.',
    });
  }
};

// @desc    Update an existing category
// @route   PUT /api/categories/:id
// @access  Private / Admin
export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const category = await Category.findById(id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
      });
    }

    if (req.body?.name !== undefined) {
      const cleanName = String(req.body.name).trim();
      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: 'Category name cannot be empty.',
        });
      }

      const duplicate = await Category.findOne({
        _id: { $ne: category._id },
        name: {
          $regex: `^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
          $options: 'i',
        },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Another category with name "${cleanName}" already exists.`,
        });
      }

      category.name = cleanName;
      category.slug = createSlug(req.body?.slug || cleanName);
    } else if (req.body?.slug !== undefined) {
      category.slug = createSlug(req.body.slug || category.name);
    }

    if (req.body?.audience !== undefined) {
      const allowedAudiences = ['All', 'Women', 'Men', 'Kids', 'Unisex'];
      const requestedAudience = String(req.body.audience).trim();
      if (allowedAudiences.includes(requestedAudience)) {
        category.audience = requestedAudience;
      }
    }

    if (req.body?.description !== undefined) {
      category.description = String(req.body.description).trim();
    }

    if (req.file) {
      if (category.imagePublicId) {
        await cloudinary.uploader.destroy(category.imagePublicId).catch(() => {});
      }
      category.image = req.file.path || req.file.secure_url || category.image;
      category.imagePublicId = req.file.filename || req.file.public_id || '';
    } else if (req.body?.image !== undefined) {
      category.image = String(req.body.image).trim();
    }

    if (req.body?.isActive !== undefined) {
      category.isActive =
        typeof req.body.isActive === 'boolean'
          ? req.body.isActive
          : String(req.body.isActive).toLowerCase() !== 'false';
    }

    await category.save();

    return res.status(200).json({
      success: true,
      message: 'Category updated successfully.',
      category,
    });
  } catch (error) {
    console.error('updateCategory error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Failed to update category.',
    });
  }
};

// @desc    Delete a category
// @route   DELETE /api/categories/:id
// @access  Private / Admin
export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Category.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
      });
    }

    if (deleted.imagePublicId) {
      await cloudinary.uploader.destroy(deleted.imagePublicId).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Category deleted successfully.',
    });
  } catch (error) {
    console.error('deleteCategory error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Failed to delete category.',
    });
  }
};