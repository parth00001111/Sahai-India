import { temporaryAdminExpiry } from "../services/temporaryAdmin.js";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

export const verifyToken = (req, res, next) => {
    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please login first"
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (decoded.temporaryAdmin === true) {
            if (!temporaryAdminExpiry(decoded.userId)) {
                return res.status(401).json({ success: false, message: "Temporary admin access ended. Sign in again." });
            }
            req.user = { ...decoded, userType: "platform_admin" };
        } else {
            req.user = decoded;
        }

        next();

    } catch (err) {
        console.log(err.message);

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
            error: err.message
        }); 
    }
};