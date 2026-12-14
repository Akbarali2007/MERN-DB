import User from "../models/User.js";
import bcrypt from "bcryptjs";

// 1. Admin Password Update Controller
export const updateAdminPassword = async (req, res, next) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const adminId = req.user.id; 

        const admin = await User.findById(adminId);
        if (!admin || admin.role !== "admin") {
            return res.status(403).json({
                status: false,
                message: "Unauthorized access! Sirf admin yeh action perform kar sakta hai."
            });
        }

        const isMatch = await bcrypt.compare(oldPassword, admin.password);
        if (!isMatch) {
            return res.status(400).json({
                status: false,
                message: "Purana password galat hai!"
            });
        }

        const salt = await bcrypt.genSalt(10);
        admin.password = await bcrypt.hash(newPassword, salt);
        await admin.save();

        res.status(200).json({
            status: true,
            message: "Admin password successfully update ho gaya hai!"
        });

    } catch (error) {
        next(error);
    }
};

// 2. Get Admin Profile
export const getAdminProfile = async (req, res, next) => {
    try {
        const admin = await User.findById(req.user.id).select("-password");
        if (!admin) {
            return res.status(404).json({ status: false, message: "Admin not found!" });
        }
        res.status(200).json({ status: true, data: admin });
    } catch (error) {
        next(error);
    }
};

// 3. Get Dashboard Stats
export const getDashboardStats = async (req, res, next) => {
    try {
        const totalUsers = await User.countDocuments();
        
        const stats = {
            totalSales: 12680,
            totalOrders: 342,
            totalCustomers: totalUsers,
            conversionRate: "3.42%"
        };

        res.status(200).json({ status: true, data: stats });
    } catch (error) {
        next(error);
    }
};