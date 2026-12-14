import User from "../models/User.js";
import bcrypt from "bcryptjs";

export const initAdmin = async () => {
    try {
        // Check karein ke system me pehle se koi admin mojood hai ya nahi
        const adminCount = await User.countDocuments({ role: "admin" });

        if (adminCount === 0) {
            const hashedPassword = await bcrypt.hash(process.env.DEFAULT_ADMIN_PASSWORD || "Admin@123456", 10);
            
            await User.create({
                name: "Main Admin",
                email: process.env.DEFAULT_ADMIN_EMAIL || "admin@store.com",
                password: hashedPassword,
                role: "admin"
            });

            console.log("📦 Single Master Admin created successfully!");
        }
    } catch (error) {
        console.error("❌ Error creating initial admin:", error.message);
    }
};