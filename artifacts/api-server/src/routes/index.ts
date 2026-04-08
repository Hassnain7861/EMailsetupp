import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import adminRouter from "./admin";
import tenantSettingsRouter from "./tenant-settings";
import trackingRouter from "./tracking";
import sendersRouter from "./senders";
import templatesRouter from "./templates";
import leadsRouter from "./leads";
import campaignsRouter from "./campaigns";
import analyticsRouter from "./analytics";
import { requireTenantOwner } from "../middleware/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(adminRouter);
router.use(tenantSettingsRouter);

router.use(trackingRouter);

const tenantApi: IRouter = Router();
tenantApi.use(requireTenantOwner);
tenantApi.use(sendersRouter);
tenantApi.use(templatesRouter);
tenantApi.use(leadsRouter);
tenantApi.use(campaignsRouter);
tenantApi.use(analyticsRouter);

router.use(tenantApi);

export default router;
