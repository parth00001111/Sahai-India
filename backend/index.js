import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import authRoute from "./src/routes/auth.routes.js";
import orgRoute from "./src/routes/org.routes.js";
import serviceRoute from "./src/routes/service.routes.js";

dotenv.config();
const port = process.env.PORT || 5000;
const app = express();

// Reflect the frontend origin so credentialed browser requests can use auth cookies.
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use("/api/v1", authRoute);
app.use("/api/v1", orgRoute);
app.use("/api/v1/organizations/services", serviceRoute);

app.get("/", (req, res) => {
    res.json({
        msg: "Server is running"
    })
})

app.listen(port, () => {
    console.log(`server running on port ${port}`);
    
})
