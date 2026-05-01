import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import walletRouter from "./wallet";
import facilitiesRouter from "./facilities";
import bookingsRouter from "./bookings";
import adminRouter from "./admin";
import earningsRouter from "./earnings";
import notificationsRouter from "./notifications";
import adminPanelRouter from "./adminPanel";
import partnerDeskRouter from "./partnerDesk";
import controlTowerRouter from "./controlTower";
import leadsRouter from "./leads";
import discoverRouter from "./discover";
import osmSyncRouter from "./osmSync";
import auditRouter from "./audit";
import aiMarketingRouter from "./aiMarketing";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(walletRouter);
router.use(facilitiesRouter);
router.use(bookingsRouter);
router.use(adminRouter);
router.use(earningsRouter);
router.use(notificationsRouter);
router.use(adminPanelRouter);
router.use(partnerDeskRouter);
router.use(controlTowerRouter);
router.use(leadsRouter);
router.use(discoverRouter);
router.use(osmSyncRouter);
router.use(auditRouter);
router.use(aiMarketingRouter);

export default router;
