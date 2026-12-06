import { Router } from 'express';
import { horarioController } from '../controllers/horario.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const horarioRouter = Router();

// Todas las rutas de horarios requieren sesión activa de un Administrador
horarioRouter.use(requireAdminAuth);

// Obtener vista general (todos los voluntarios activos y sus jornadas)
horarioRouter.get('/general', (req, res, next) => horarioController.getGeneral(req, res, next));

// Obtener horario individual (activos e historial)
horarioRouter.get('/:id', (req, res, next) => horarioController.getIndividual(req, res, next));

// Modificar días y horas del horario de un voluntario
horarioRouter.put('/:id', (req, res, next) => horarioController.updateIndividual(req, res, next));

export { horarioRouter };