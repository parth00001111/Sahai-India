import { Router } from "express";
 
import { signin, signup } from "../controllers/authController.js";

 
const router = Router();
 
router.post("/signup", signup);
router.post("/signin", signin);
router.post("/signout", (_req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  });
  return res.json({ success: true, message: "Signed out successfully" });
});
 
export default router;
 
