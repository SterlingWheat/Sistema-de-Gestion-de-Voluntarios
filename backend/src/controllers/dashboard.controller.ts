import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { dashboardService } from '../services/dashboard.service';

function isValidCalendarDate(dateStr: string): boolean {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return false;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

const dashboardQuerySchema = z.object({
  fecha: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD')
    .refine((val) => isValidCalendarDate(val), {
      message: 'La fecha indicada no es una fecha calendario válida',
    })
    .optional(),
});

export class DashboardController {
  public async getKpis(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fecha } = dashboardQuerySchema.parse(req.query);
      const data = await dashboardService.getDashboardKpis(fecha);
      res.status(200).json(data);
    } catch (error) {
      next(error);
    }
  }
}

export const dashboardController = new DashboardController();