import { receiveComplaintPhoto } from "../services/complaintPhoto.js";
import { citizenPhoto, listDepartments } from "../controllers/complaintEvidenceController.js";
import { answerQuestion } from "../controllers/complaintWorkflowController.js";
import { Router } from "express";
import { closeComplaint, createComplaint, getCitizenDashboard } from "../controllers/citizenController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const routes = Router();

routes.use(verifyToken);
routes.get("/dashboard", getCitizenDashboard);
routes.get("/departments", listDepartments);
routes.get("/complaints/:id/proof", citizenPhoto);
routes.post("/complaints", receiveComplaintPhoto, createComplaint);
routes.patch("/complaints/:id/close", closeComplaint);

routes.post("/complaints/:id/questions/:questionId/answer", answerQuestion);

export default routes;
