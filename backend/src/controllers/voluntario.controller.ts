import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middlewares/error.middleware';
import {
  createVoluntarioSchema,
  listVoluntariosQuerySchema,
  reactivateVoluntarioSchema,
  updateDocumentacionSchema,
  updateEstadoVoluntarioSchema,
  updateVoluntarioSchema,
  voluntarioService,
} from '../services/voluntario.service';

function parseVoluntarioIdParam(rawId: string | undefined): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, 'Identificador de voluntario inválido');
  }
  return parsed;
}

export class VoluntarioController {
  public async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = createVoluntarioSchema.parse(req.body);
      const voluntario = await voluntarioService.createVoluntario(data);

      res.status(201).json({
        message: 'Voluntario registrado correctamente',
        voluntario,
      });
    } catch (error) {
      next(error);
    }
  }

  public async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = listVoluntariosQuerySchema.parse(req.query);
      const voluntarios = await voluntarioService.listVoluntarios(filters);

      res.status(200).json({ voluntarios });
    } catch (error) {
      next(error);
    }
  }

  public async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const voluntario = await voluntarioService.getVoluntarioById(voluntarioId);

      res.status(200).json({ voluntario });
    } catch (error) {
      next(error);
    }
  }

  public async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const data = updateVoluntarioSchema.parse(req.body);
      const voluntario = await voluntarioService.updateVoluntario(voluntarioId, data);

      res.status(200).json({
        message: 'Información del voluntario actualizada correctamente',
        voluntario,
      });
    } catch (error) {
      next(error);
    }
  }

  public async updateDocumentacion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const data = updateDocumentacionSchema.parse(req.body);
      const voluntario = await voluntarioService.updateDocumentacion(voluntarioId, data);

      res.status(200).json({
        message: 'Documentación del voluntario actualizada correctamente',
        voluntario,
      });
    } catch (error) {
      next(error);
    }
  }

  public async updateEstado(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const data = updateEstadoVoluntarioSchema.parse(req.body);
      const voluntario = await voluntarioService.updateEstadoVoluntario(voluntarioId, data);

      const message =
        data.estado === 'Finalizado'
          ? 'Periodo de voluntariado finalizado correctamente'
          : `Estado del voluntario actualizado a ${data.estado} correctamente`;

      res.status(200).json({
        message,
        voluntario,
      });
    } catch (error) {
      next(error);
    }
  }

  public async reactivate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const data = reactivateVoluntarioSchema.parse(req.body ?? {});
      const voluntario = await voluntarioService.reactivateVoluntario(voluntarioId, data);

      res.status(200).json({
        message: 'Voluntario reactivado e iniciado nuevo periodo correctamente',
        voluntario,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const voluntarioController = new VoluntarioController();