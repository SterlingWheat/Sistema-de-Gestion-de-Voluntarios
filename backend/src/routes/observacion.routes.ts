import { Router } from 'express';
import { observacionController } from '../controllers/observacion.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const observacionRouter = Router();

observacionRouter.use(requireAdminAuth);

// Consultar historial de observaciones por voluntario
observacionRouter.get('/voluntario/:voluntarioId', (req, res, next) =>
  observacionController.getByVoluntario(req, res, next)
);

// Consultar o listar observaciones (con filtro opcional ?voluntarioId=...)
observacionRouter.get('/', (req, res, next) =>
  observacionController.list(req, res, next)
);

// Obtener una observación por ID
observacionRouter.get('/:id', (req, res, next) =>
  observacionController.getById(req, res, next)
);

// Registrar observación individual asociada a un voluntario
observacionRouter.post('/', (req, res, next) =>
  observacionController.create(req, res, next)
);

// Editar una observación existente
observacionRouter.put('/:id', (req, res, next) =>
  observacionController.update(req, res, next)
);
observacionRouter.patch('/:id', (req, res, next) =>
  observacionController.update(req, res, next)
);

// Eliminar una observación existente
observacionRouter.delete('/:id', (req, res, next) =>
  observacionController.remove(req, res, next)
);

export { observacionRouter };