import { Router } from 'express';
import { asistenciaController } from '../controllers/asistencia.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const asistenciaRouter = Router();

asistenciaRouter.use(requireAdminAuth);

// Consulta diaria habilitada y registros de asistencia por fecha (?fecha=YYYY-MM-DD)
asistenciaRouter.get('/diaria', (req, res, next) =>
  asistenciaController.getDiaria(req, res, next)
);

// Historial de asistencia por voluntario (con filtro opcional ?fecha=YYYY-MM-DD)
asistenciaRouter.get('/voluntario/:voluntarioId', (req, res, next) =>
  asistenciaController.getByVoluntario(req, res, next)
);

// Consulta de asistencias por fecha y/o filtros (?fecha=...&voluntarioId=...)
asistenciaRouter.get('/', (req, res, next) =>
  asistenciaController.list(req, res, next)
);

// Registrar asistencia individual (Presente / Ausente)
asistenciaRouter.post('/', (req, res, next) =>
  asistenciaController.create(req, res, next)
);

// Modificar un registro de asistencia existente por parte del administrador
asistenciaRouter.put('/:id', (req, res, next) =>
  asistenciaController.update(req, res, next)
);
asistenciaRouter.patch('/:id', (req, res, next) =>
  asistenciaController.update(req, res, next)
);

export { asistenciaRouter };