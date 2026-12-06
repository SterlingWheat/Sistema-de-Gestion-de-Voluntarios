import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middlewares/error.middleware';
import { horarioService, updateHorarioSchema } from '../services/horario.service';

function parseVoluntarioIdParam(rawId: string | undefined): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, 'Identificador de voluntario inválido');
  }
  return parsed;
}

export class HorarioController {
  public async getGeneral(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const horarios = await horarioService.getHorariosActivosGeneral();
      res.status(200).json({ horarios });
    } catch (error) {
      next(error);
    }
  }

  public async getIndividual(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const horario = await horarioService.getHorarioVoluntario(voluntarioId);
      res.status(200).json({ horario });
    } catch (error) {
      next(error);
    }
  }

  public async updateIndividual(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const voluntarioId = parseVoluntarioIdParam(req.params.id);
      const data = updateHorarioSchema.parse(req.body);
      const horario = await horarioService.updateHorarioVoluntario(voluntarioId, data);

      res.status(200).json({
        message: 'Horario actualizado correctamente',
        horario,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const horarioController = new HorarioController();