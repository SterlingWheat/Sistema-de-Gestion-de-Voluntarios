import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middlewares/error.middleware';
import {
  createObservacionSchema,
  listObservacionesQuerySchema,
  observacionService,
  updateObservacionSchema,
} from '../services/observacion.service';

function parsePositiveIdParam(rawId: string | undefined, label: string): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `Identificador de ${label} inválido`);
  }
  return parsed;
}

export class ObservacionController {
  public async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = listObservacionesQuerySchema.parse(req.query);
      const observaciones = await observacionService.listObservaciones(filters);
      res.status(200).json({ observaciones });
    } catch (error) {
      next(error);
    }
  }

  public async getByVoluntario(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const voluntarioId = parsePositiveIdParam(req.params.voluntarioId, 'voluntario');
      const historial = await observacionService.getHistorialVoluntario(voluntarioId);
      res.status(200).json(historial);
    } catch (error) {
      next(error);
    }
  }

  public async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const observacionId = parsePositiveIdParam(req.params.id, 'observación');
      const observacion = await observacionService.getObservacionById(observacionId);
      res.status(200).json({ observacion });
    } catch (error) {
      next(error);
    }
  }

  public async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.admin?.id;
      if (!adminId) {
        throw new HttpError(401, 'Sesión de administrador requerida');
      }

      const input = createObservacionSchema.parse(req.body);
      const observacion = await observacionService.crearObservacion(input, adminId);

      res.status(201).json({
        message: 'Observación registrada correctamente',
        observacion,
      });
    } catch (error) {
      next(error);
    }
  }

  public async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const observacionId = parsePositiveIdParam(req.params.id, 'observación');
      const input = updateObservacionSchema.parse(req.body);
      const observacion = await observacionService.actualizarObservacion(observacionId, input);

      res.status(200).json({
        message: 'Observación actualizada correctamente',
        observacion,
      });
    } catch (error) {
      next(error);
    }
  }

  public async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const observacionId = parsePositiveIdParam(req.params.id, 'observación');
      const deleted = await observacionService.eliminarObservacion(observacionId);

      res.status(200).json({
        message: 'Observación eliminada correctamente',
        observacion: deleted,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const observacionController = new ObservacionController();