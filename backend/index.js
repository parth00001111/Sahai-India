import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import adminRoute from "./src/routes/admin.routes.js";
import authRoute from "./src/routes/auth.routes.js";
import orgRoute from "./src/routes/org.routes.js";
import serviceRoute from "./src/routes/service.routes.js";
import citizenRoute from "./src/routes/citizen.routes.js";

dotenv.config();
const port = process.env.PORT || 5001;
const app = express();

app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use("/api/v1/admin", adminRoute);
app.use("/api/v1", authRoute);
app.use("/api/v1/organizations/services", serviceRoute);
app.use("/api/v1/citizen", citizenRoute);
app.use("/api/v1", orgRoute);

app.get("/", (req, res) => {
    res.json({
        msg: "Server is running"
    })
})

app.listen(port, (error) => {
    if (error) {
        console.error(`Could not start server on port ${port}:`, error.message);
        process.exitCode = 1;
        return;
    }
    console.log(`server running on port ${port}`);
});
