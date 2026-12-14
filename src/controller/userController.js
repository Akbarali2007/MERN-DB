import User from "../models/User.js";

// 1. Get All Users (Sirf Admin ke liye - Admin dashboard me use hoga)
export const getuser = async (req, res, next) => {
    try {
        const limit = Number(req.query.limit) || 10;
        const skip = Number(req.query.skip) || 0;
        const sort = req.query.sort || "-createdAt";

        const users = await User.find()
            .select("-password")
            .limit(limit)
            .skip(skip)
            .sort(sort);

        res.status(200).json({
            status: true,
            message: "data received successfully!",
            data: users
        });
    } catch (error) {
        res.status(500).json({
            status: false,
            message: error.message
        });
    }
};

// 2. Update User Profile (Logged-in user apni profile update karega)
export const updateUser = async (req, res, next) => {
    try {
        const { name, phone } = req.body; // Sirf allowed fields lein, role/password update yahan allow na ho
        const userId = req.user.id; // verifyToken middleware se user ki ID mil jayegi (Cookies ke zariye)

        // Security check: Agar koi user role ya password update karne ki koshish kare toh use block karein
        if (req.body.role || req.body.password) {
            return res.status(400).json({
                status: false,
                message: "Aap role ya password is route se update nahi kar sakte!"
            });
        }

        let user = await User.findByIdAndUpdate(
            userId, 
            { name, phone }, // Sirf safe fields update hon gi
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User nahi mila!"
            });
        }

        res.status(200).json({
            status: true,
            message: "User profile successfully update ho gayi hai!",
            data: user
        });

    } catch (error) {
        next(error);
    }
};