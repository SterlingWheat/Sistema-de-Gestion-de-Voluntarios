import { NextFunction, Request, Response } from 'express';
import { reportesService } from '../services/reportes.service';
import { listVoluntariosQuerySchema } from '../services/voluntario.service';

function sanitizeFilenamePart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '');
}

function buildReportFilename(extension: 'xlsx' | 'pdf', estado?: string): string {
  const parts = ['reporte_voluntarios'];
  if (estado) {
    parts.push(sanitizeFilenamePart(estado));
  } else {
    parts.push('general');
  }
  const today = new Date().toISOString().slice(0, 10);
  parts.push(today);
  return `${parts.join('_')}.${extension}`;
}

export class ReportesController {
  public async exportVoluntariosExcel(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const filters = listVoluntariosQuerySchema.parse(req.query);
      const buffer = await reportesService.generarReporteVoluntariosExcel(filters);
      const filename = buildReportFilename('xlsx', filters.estado);

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.status(200).send(buffer);
    } catch (error) {
      next(error);
    }
  }

  public async exportVoluntariosPdf(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const filters = listVoluntariosQuerySchema.parse(req.query);
      const buffer = await reportesService.generarReporteVoluntariosPdf(filters);
      const filename = buildReportFilename('pdf', filters.estado);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.status(200).send(buffer);
    } catch (error) {
      next(error);
    }
  }
}

export const reportesController = new ReportesController();