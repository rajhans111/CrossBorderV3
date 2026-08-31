import { Router } from "express";
import {
  getBuyers,
  getDashboard,
  getVirtualAccount,
  postBuyer,
  postOnboarding,
} from "../controllers/exporterController.js";

export const exporterRouter = Router();

exporterRouter.get("/dashboard", getDashboard);
exporterRouter.get("/virtual-account", getVirtualAccount);
exporterRouter.get("/buyers", getBuyers);
exporterRouter.post("/buyers", postBuyer);
exporterRouter.post("/onboarding", postOnboarding);
