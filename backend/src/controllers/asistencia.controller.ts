import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middlewares/error.middleware';
import {
  asistenciaService,
  createAsistenciaSchema,
  fechaQuerySchema,
  listAsistenciasQuerySchema,
  updateAsistenciaSchema,
} from '../services/asistencia.service';

function parsePositiveIdParam(rawId: string | undefined, label: string): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `Identificador de ${label} inválido`);
  }
  return parsed;
}

export class AsistenciaController {
  public async getDiaria(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fecha } = fechaQuerySchema.parse(req.query);
      const data = await asistenciaService.getAsistenciaDiaria(fecha);
      res.status(200).json(data);
    } catch (error) {
      next(error);
    }
  }

  public async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = listAsistenciasQuerySchema.parse(req.query);
      const asistencias = await asistenciaService.listAsistencias(filters);
      res.status(200).json({ asistencias });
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
      const filters = listAsistenciasQuerySchema.parse({
        ...req.query,
        voluntarioId,
      });
      const historial = await asistenciaService.getHistorialVoluntario(
        voluntarioId,
        filters.fecha
      );
      res.status(200).json(historial);
    } catch (error) {
      next(error);
    }
  }

  public async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = createAsistenciaSchema.parse(req.body);
      const asistencia = await asistenciaService.registrarAsistencia(input);

      res.status(201).json({
        message: 'Asistencia registrada correctamente',
        asistencia,
      });
    } catch (error) {
      next(error);
    }
  }

  public async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const asistenciaId = parsePositiveIdParam(req.params.id, 'asistencia');
      const input = updateAsistenciaSchema.parse(req.body);
      const asistencia = await asistenciaService.actualizarAsistencia(asistenciaId, input);

      res.status(200).json({
        message: 'Asistencia actualizada correctamente',
        asistencia,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const asistenciaController = new AsistenciaController();