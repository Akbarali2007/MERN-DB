import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    description: {
        type: String
    },
    price: {
        type: Number,
        required: true
    },
    category: {
        type: String
    },
    image: {
        type: String
    },
    images: {
        type: [String],
        default: [],
        validate: {
            validator: function (arr) {
                return Array.isArray(arr) && arr.length <= 4;
            },
            message: "Maximum 4 images allow hain."
        }
    },
    stock: {
        type: Number,
        default: 0,
    }
}, {
    timestamps: true,
});

// Fix: Check if model already exists to prevent OverwriteModelError during hot reload
const Product = mongoose.models.Product || mongoose.model('Product', productSchema);

export default Product;