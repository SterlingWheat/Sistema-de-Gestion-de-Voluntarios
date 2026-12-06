import { Router } from 'express';
import { voluntarioController } from '../controllers/voluntario.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const voluntarioRouter = Router();

voluntarioRouter.use(requireAdminAuth);

voluntarioRouter.get('/', (req, res, next) => voluntarioController.list(req, res, next));
voluntarioRouter.post('/', (req, res, next) => voluntarioController.create(req, res, next));
voluntarioRouter.get('/:id', (req, res, next) => voluntarioController.getById(req, res, next));
voluntarioRouter.put('/:id', (req, res, next) => voluntarioController.update(req, res, next));
voluntarioRouter.patch('/:id/documentacion', (req, res, next) =>
  voluntarioController.updateDocumentacion(req, res, next)
);
voluntarioRouter.patch('/:id/estado', (req, res, next) =>
  voluntarioController.updateEstado(req, res, next)
);
voluntarioRouter.post('/:id/reactivar', (req, res, next) =>
  voluntarioController.reactivate(req, res, next)
);

export { voluntarioRouter };