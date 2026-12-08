import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const dashboardRouter = Router();

dashboardRouter.use(requireAdminAuth);

// Indicadores generales del dashboard (?fecha=YYYY-MM-DD opcional)
dashboardRouter.get('/kpis', (req, res, next) => dashboardController.getKpis(req, res, next));
dashboardRouter.get('/resumen', (req, res, next) => dashboardController.getKpis(req, res, next));

export { dashboardRouter };