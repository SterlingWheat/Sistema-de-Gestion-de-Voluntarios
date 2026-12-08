import { Router } from 'express';
import { reportesController } from '../controllers/reportes.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const reportesRouter = Router();

reportesRouter.use(requireAdminAuth);

// Descarga de listado general de voluntarios (filtros opcionales: ?estado=Activo|Inactivo|Finalizado&tipoVinculacion=Voluntario|Pasante&q=...)
reportesRouter.get('/voluntarios/excel', (req, res, next) =>
  reportesController.exportVoluntariosExcel(req, res, next)
);
reportesRouter.get('/voluntarios/pdf', (req, res, next) =>
  reportesController.exportVoluntariosPdf(req, res, next)
);

export { reportesRouter };