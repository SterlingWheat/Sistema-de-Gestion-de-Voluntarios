import { z } from 'zod';
import { query } from '../config/db';
import { HttpError } from '../middlewares/error.middleware';
import type { TipoVinculacion } from './voluntario.service';

const dateIsoSchema = z
  .string({ required_error: 'La fecha es obligatoria' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD')
  .refine((val) => isValidCalendarDate(val), {
    message: 'La fecha indicada no es una fecha calendario válida',
  });

const BOLIVIA_TIMEZONE = 'America/La_Paz';

function getLocalTodayIso(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOLIVIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';

  return `${year}-${month}-${day}`;
}

export const listObservacionesQuerySchema = z.object({
  voluntarioId: z.coerce.number().int().positive().optional(),
});

export const createObservacionSchema = z.object({
  voluntarioId: z.coerce
    .number({ required_error: 'El voluntario es obligatorio' })
    .int('El identificador de voluntario debe ser un entero')
    .positive('El identificador de voluntario debe ser positivo'),
  fecha: dateIsoSchema.optional().default(() => getLocalTodayIso()),
  descripcion: z
    .string({ required_error: 'La descripción de la observación es obligatoria' })
    .trim()
    .min(1, 'La descripción de la observación no puede estar vacía')
    .max(500, 'La descripción de la observación no puede exceder 500 caracteres'),
});

export const updateObservacionSchema = z.object({
  fecha: dateIsoSchema.optional(),
  descripcion: z
    .string({ required_error: 'La descripción de la observación es obligatoria' })
    .trim()
    .min(1, 'La descripción de la observación no puede estar vacía')
    .max(500, 'La descripción de la observación no puede exceder 500 caracteres'),
});

export type ListObservacionesQuery = z.infer<typeof listObservacionesQuerySchema>;
export type CreateObservacionInput = z.infer<typeof createObservacionSchema>;
export type UpdateObservacionInput = z.infer<typeof updateObservacionSchema>;

export interface ObservacionRegistro {
  id: number;
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  tipoVinculacion: TipoVinculacion;
  administradorId: number;
  administradorNombre: string;
  administradorUsuario: string;
  fecha: string;
  descripcion: string;
  fechaCreacion: string;
}

export interface HistorialObservacionesVoluntarioResponse {
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  totalObservaciones: number;
  observaciones: ObservacionRegistro[];
}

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

function getPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr.code ?? pgErr.cause?.code;
}

const OBSERVACION_SELECT = `
  SELECT
    o.id,
    o.voluntario_id AS "voluntarioId",
    v.nombre_completo AS "nombreCompleto",
    v.carnet_identidad AS "carnetIdentidad",
    v.tipo_vinculacion AS "tipoVinculacion",
    o.administrador_id AS "administradorId",
    a.nombre_completo AS "administradorNombre",
    a.usuario AS "administradorUsuario",
    TO_CHAR(o.fecha, 'YYYY-MM-DD') AS "fecha",
    o.descripcion,
    o.fecha_creacion::text AS "fechaCreacion"
  FROM observacion o
  INNER JOIN voluntario v ON v.id = o.voluntario_id
  INNER JOIN administrador a ON a.id = o.administrador_id
`;

export class ObservacionService {
  public async listObservaciones(
    filters: ListObservacionesQuery = {}
  ): Promise<ObservacionRegistro[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.voluntarioId) {
      params.push(filters.voluntarioId);
      conditions.push(`o.voluntario_id = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await query<ObservacionRegistro>(
      `${OBSERVACION_SELECT}
       ${whereClause}
       ORDER BY o.fecha DESC, o.fecha_creacion DESC, o.id DESC`,
      params
    );

    return result.rows;
  }

  public async getHistorialVoluntario(
    voluntarioId: number
  ): Promise<HistorialObservacionesVoluntarioResponse> {
    const volResult = await query<{
      id: number;
      nombreCompleto: string;
      carnetIdentidad: string;
    }>(
      `SELECT
         id,
         nombre_completo AS "nombreCompleto",
         carnet_identidad AS "carnetIdentidad"
       FROM voluntario
       WHERE id = $1
       LIMIT 1`,
      [voluntarioId]
    );

    const voluntario = volResult.rows[0];
    if (!voluntario) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    const observaciones = await this.listObservaciones({ voluntarioId });

    return {
      voluntarioId: voluntario.id,
      nombreCompleto: voluntario.nombreCompleto,
      carnetIdentidad: voluntario.carnetIdentidad,
      totalObservaciones: observaciones.length,
      observaciones,
    };
  }

  public async getObservacionById(observacionId: number): Promise<ObservacionRegistro> {
    const result = await query<ObservacionRegistro>(
      `${OBSERVACION_SELECT}
       WHERE o.id = $1
       LIMIT 1`,
      [observacionId]
    );

    const observacion = result.rows[0];
    if (!observacion) {
      throw new HttpError(404, 'Observación no encontrada');
    }

    return observacion;
  }

  public async crearObservacion(
    input: CreateObservacionInput,
    administradorId: number
  ): Promise<ObservacionRegistro> {
    const volResult = await query<{ id: number }>(
      `SELECT id
       FROM voluntario
       WHERE id = $1
       LIMIT 1`,
      [input.voluntarioId]
    );

    if (!volResult.rows[0]) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    const adminResult = await query<{ id: number }>(
      `SELECT id
       FROM administrador
       WHERE id = $1
       LIMIT 1`,
      [administradorId]
    );

    if (!adminResult.rows[0]) {
      throw new HttpError(404, 'Administrador no encontrado');
    }

    try {
      const inserted = await query<{ id: number }>(
        `INSERT INTO observacion (
           voluntario_id,
           administrador_id,
           fecha,
           descripcion
         )
         VALUES ($1, $2, $3::date, $4)
         RETURNING id`,
        [input.voluntarioId, administradorId, input.fecha, input.descripcion]
      );

      const newId = inserted.rows[0]!.id;
      return this.getObservacionById(newId);
    } catch (error) {
      const code = getPgErrorCode(error);
      if (code === '23514') {
        throw new HttpError(
          400,
          'La descripción de la observación no puede estar vacía'
        );
      }
      if (code === '23503') {
        throw new HttpError(
          404,
          'El voluntario o el administrador indicado no existe'
        );
      }
      throw error;
    }
  }

  public async actualizarObservacion(
    observacionId: number,
    input: UpdateObservacionInput
  ): Promise<ObservacionRegistro> {
    const existingResult = await query<{ id: number; fecha: string }>(
      `SELECT id, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha
       FROM observacion
       WHERE id = $1
       LIMIT 1`,
      [observacionId]
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Observación no encontrada');
    }

    const nextFecha = input.fecha ?? existing.fecha;

    try {
      await query(
        `UPDATE observacion
         SET fecha = $1::date,
             descripcion = $2
         WHERE id = $3`,
        [nextFecha, input.descripcion, observacionId]
      );

      return this.getObservacionById(observacionId);
    } catch (error) {
      const code = getPgErrorCode(error);
      if (code === '23514') {
        throw new HttpError(
          400,
          'La descripción de la observación no puede estar vacía'
        );
      }
      throw error;
    }
  }

  public async eliminarObservacion(observacionId: number): Promise<ObservacionRegistro> {
    const existing = await this.getObservacionById(observacionId);

    const deletedResult = await query<{ id: number }>(
      `DELETE FROM observacion
       WHERE id = $1
       RETURNING id`,
      [observacionId]
    );

    if (!deletedResult.rows[0]) {
      throw new HttpError(404, 'Observación no encontrada');
    }

    return existing;
  }
}

export const observacionService = new ObservacionService();