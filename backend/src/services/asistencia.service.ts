import { z } from 'zod';
import { query } from '../config/db';
import { HttpError } from '../middlewares/error.middleware';

const dateIsoSchema = z
  .string({ required_error: 'La fecha es obligatoria' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD')
  .refine((val) => isValidCalendarDate(val), {
    message: 'La fecha indicada no es una fecha calendario válida',
  });

export const fechaQuerySchema = z.object({
  fecha: dateIsoSchema.optional(),
});

export const listAsistenciasQuerySchema = z.object({
  fecha: dateIsoSchema.optional(),
  voluntarioId: z.coerce.number().int().positive().optional(),
});

export const createAsistenciaSchema = z.object({
  voluntarioId: z.coerce
    .number({ required_error: 'El voluntario es obligatorio' })
    .int('El identificador de voluntario debe ser un entero')
    .positive('El identificador de voluntario debe ser positivo'),
  fecha: dateIsoSchema,
  asistio: z.boolean({
    required_error: 'El estado de asistencia (Presente/Ausente) es obligatorio',
    invalid_type_error: 'El campo asistio debe ser booleano',
  }),
});

export const updateAsistenciaSchema = z.object({
  asistio: z.boolean({
    required_error: 'El estado de asistencia (Presente/Ausente) es obligatorio',
    invalid_type_error: 'El campo asistio debe ser booleano',
  }),
});

export type FechaQueryInput = z.infer<typeof fechaQuerySchema>;
export type ListAsistenciasQuery = z.infer<typeof listAsistenciasQuerySchema>;
export type CreateAsistenciaInput = z.infer<typeof createAsistenciaSchema>;
export type UpdateAsistenciaInput = z.infer<typeof updateAsistenciaSchema>;

export type EstadoAsistenciaTexto = 'Presente' | 'Ausente';

export interface AsistenciaRegistro {
  id: number;
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  tipoVinculacion: 'Voluntario' | 'Pasante';
  fecha: string;
  asistio: boolean;
  estadoAsistencia: EstadoAsistenciaTexto;
  diaSemana: number | null;
  horaInicio: string | null;
  horaFin: string | null;
}

export interface AsistenciaDiariaItem {
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  tipoVinculacion: 'Voluntario' | 'Pasante';
  periodoId: number;
  fechaIngreso: string;
  fechaConclusion: string | null;
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
  asistenciaId: number | null;
  asistio: boolean | null;
  estadoAsistencia: EstadoAsistenciaTexto | 'Pendiente';
}

export interface AsistenciaDiariaResponse {
  fecha: string;
  diaSemana: number;
  esDomingo: boolean;
  habilitados: AsistenciaDiariaItem[];
}

export interface HistorialAsistenciaVoluntarioResponse {
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  totalRegistros: number;
  totalPresentes: number;
  totalAusentes: number;
  registros: AsistenciaRegistro[];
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

function getIsoDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

function toEstadoTexto(asistio: boolean): EstadoAsistenciaTexto {
  return asistio ? 'Presente' : 'Ausente';
}

function resolveEstadoDiario(asistio: boolean | null | undefined): EstadoAsistenciaTexto | 'Pendiente' {
  if (asistio === null || asistio === undefined) {
    return 'Pendiente';
  }
  return toEstadoTexto(asistio);
}

function getPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr.code ?? pgErr.cause?.code;
}

function getPgErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const pgErr = error as { message?: string; cause?: { message?: string } };
  return pgErr.message ?? pgErr.cause?.message ?? '';
}

export class AsistenciaService {
  public async getAsistenciaDiaria(fechaParam?: string): Promise<AsistenciaDiariaResponse> {
    const fecha = fechaParam ?? getLocalTodayIso();
    const diaSemana = getIsoDayOfWeek(fecha);

    if (diaSemana < 1 || diaSemana > 6) {
      return {
        fecha,
        diaSemana,
        esDomingo: true,
        habilitados: [],
      };
    }

    const result = await query<{
      voluntarioId: number;
      nombreCompleto: string;
      carnetIdentidad: string;
      tipoVinculacion: 'Voluntario' | 'Pasante';
      periodoId: number;
      fechaIngreso: string;
      fechaConclusion: string | null;
      diaSemana: number;
      horaInicio: string;
      horaFin: string;
      asistenciaId: number | null;
      asistio: boolean | null;
    }>(
      `SELECT DISTINCT ON (v.id)
         v.id AS "voluntarioId",
         v.nombre_completo AS "nombreCompleto",
         v.carnet_identidad AS "carnetIdentidad",
         v.tipo_vinculacion AS "tipoVinculacion",
         pv.id AS "periodoId",
         TO_CHAR(pv.fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngreso",
         TO_CHAR(pv.fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusion",
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin",
         a.id AS "asistenciaId",
         a.asistio AS "asistio"
       FROM voluntario v
       INNER JOIN periodo_voluntariado pv
         ON pv.voluntario_id = v.id
        AND pv.estado = 'Activo'
        AND pv.fecha_ingreso <= $1::date
        AND (pv.fecha_conclusion IS NULL OR pv.fecha_conclusion >= $1::date)
       INNER JOIN horario h
         ON h.voluntario_id = v.id
        AND h.dia_semana = $2::smallint
        AND h.fecha_desde <= $1::date
        AND (h.fecha_hasta IS NULL OR h.fecha_hasta >= $1::date)
        AND (h.periodo_voluntariado_id IS NULL OR h.periodo_voluntariado_id = pv.id)
       LEFT JOIN asistencia a
         ON a.voluntario_id = v.id
        AND a.fecha = $1::date
       ORDER BY
         v.id,
         COALESCE(h.numero_version, 1) DESC,
         h.id DESC`,
      [fecha, diaSemana]
    );

    const habilitados: AsistenciaDiariaItem[] = result.rows
      .map((row): AsistenciaDiariaItem => ({
        voluntarioId: row.voluntarioId,
        nombreCompleto: row.nombreCompleto,
        carnetIdentidad: row.carnetIdentidad,
        tipoVinculacion: row.tipoVinculacion,
        periodoId: row.periodoId,
        fechaIngreso: row.fechaIngreso,
        fechaConclusion: row.fechaConclusion,
        diaSemana: row.diaSemana,
        horaInicio: row.horaInicio,
        horaFin: row.horaFin,
        asistenciaId: row.asistenciaId,
        asistio: row.asistio,
        estadoAsistencia: resolveEstadoDiario(row.asistio),
      }))
      .sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'));

    return {
      fecha,
      diaSemana,
      esDomingo: false,
      habilitados,
    };
  }

  public async listAsistencias(
    filters: ListAsistenciasQuery = {}
  ): Promise<AsistenciaRegistro[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.fecha) {
      params.push(filters.fecha);
      conditions.push(`a.fecha = $${params.length}::date`);
    }

    if (filters.voluntarioId) {
      params.push(filters.voluntarioId);
      conditions.push(`a.voluntario_id = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await query<{
      id: number;
      voluntarioId: number;
      nombreCompleto: string;
      carnetIdentidad: string;
      tipoVinculacion: 'Voluntario' | 'Pasante';
      fecha: string;
      asistio: boolean;
      diaSemana: number | null;
      horaInicio: string | null;
      horaFin: string | null;
    }>(
      `SELECT
         a.id,
         a.voluntario_id AS "voluntarioId",
         v.nombre_completo AS "nombreCompleto",
         v.carnet_identidad AS "carnetIdentidad",
         v.tipo_vinculacion AS "tipoVinculacion",
         TO_CHAR(a.fecha, 'YYYY-MM-DD') AS "fecha",
         a.asistio,
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin"
       FROM asistencia a
       INNER JOIN voluntario v ON v.id = a.voluntario_id
       LEFT JOIN LATERAL (
         SELECT h2.dia_semana, h2.hora_inicio, h2.hora_fin
         FROM horario h2
         WHERE h2.voluntario_id = a.voluntario_id
           AND h2.dia_semana = EXTRACT(ISODOW FROM a.fecha)::smallint
           AND h2.fecha_desde <= a.fecha
           AND (h2.fecha_hasta IS NULL OR h2.fecha_hasta >= a.fecha)
         ORDER BY COALESCE(h2.numero_version, 1) DESC, h2.id DESC
         LIMIT 1
       ) h ON TRUE
       ${whereClause}
       ORDER BY a.fecha DESC, v.nombre_completo ASC, a.id DESC`,
      params
    );

    return result.rows.map(
      (row): AsistenciaRegistro => ({
        ...row,
        estadoAsistencia: toEstadoTexto(row.asistio),
      })
    );
  }

  public async getHistorialVoluntario(
    voluntarioId: number,
    fechaFilter?: string
  ): Promise<HistorialAsistenciaVoluntarioResponse> {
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

    const registros = await this.listAsistencias({
      voluntarioId,
      fecha: fechaFilter,
    });

    const totalPresentes = registros.filter((r) => r.asistio).length;
    const totalAusentes = registros.filter((r) => !r.asistio).length;

    return {
      voluntarioId: voluntario.id,
      nombreCompleto: voluntario.nombreCompleto,
      carnetIdentidad: voluntario.carnetIdentidad,
      totalRegistros: registros.length,
      totalPresentes,
      totalAusentes,
      registros,
    };
  }

  public async registrarAsistencia(
    input: CreateAsistenciaInput
  ): Promise<AsistenciaRegistro> {
    const diaSemana = getIsoDayOfWeek(input.fecha);
    if (diaSemana < 1 || diaSemana > 6) {
      throw new HttpError(
        400,
        'No se pueden registrar asistencias en domingo ni en días sin horario asignado'
      );
    }

    const eligibilidadResult = await query<{
      voluntarioId: number;
      nombreCompleto: string;
      carnetIdentidad: string;
      tipoVinculacion: 'Voluntario' | 'Pasante';
      estadoPeriodo: string | null;
      tieneHorario: boolean;
      diaSemana: number | null;
      horaInicio: string | null;
      horaFin: string | null;
    }>(
      `SELECT
         v.id AS "voluntarioId",
         v.nombre_completo AS "nombreCompleto",
         v.carnet_identidad AS "carnetIdentidad",
         v.tipo_vinculacion AS "tipoVinculacion",
         pv.estado AS "estadoPeriodo",
         (h.id IS NOT NULL) AS "tieneHorario",
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin"
       FROM voluntario v
       LEFT JOIN periodo_voluntariado pv
         ON pv.voluntario_id = v.id
        AND pv.estado = 'Activo'
        AND pv.fecha_ingreso <= $2::date
        AND (pv.fecha_conclusion IS NULL OR pv.fecha_conclusion >= $2::date)
       LEFT JOIN LATERAL (
         SELECT h2.id, h2.dia_semana, h2.hora_inicio, h2.hora_fin
         FROM horario h2
         WHERE h2.voluntario_id = v.id
           AND h2.dia_semana = $3::smallint
           AND h2.fecha_desde <= $2::date
           AND (h2.fecha_hasta IS NULL OR h2.fecha_hasta >= $2::date)
           AND (pv.id IS NULL OR h2.periodo_voluntariado_id IS NULL OR h2.periodo_voluntariado_id = pv.id)
         ORDER BY COALESCE(h2.numero_version, 1) DESC, h2.id DESC
         LIMIT 1
       ) h ON TRUE
       WHERE v.id = $1
       LIMIT 1`,
      [input.voluntarioId, input.fecha, diaSemana]
    );

    const elig = eligibilidadResult.rows[0];
    if (!elig) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    if (elig.estadoPeriodo !== 'Activo') {
      throw new HttpError(
        400,
        'Solo se puede registrar asistencia para voluntarios con un periodo de voluntariado Activo vigente en la fecha indicada'
      );
    }

    if (!elig.tieneHorario) {
      throw new HttpError(
        400,
        'El voluntario no tiene asignado este día en su horario vigente para la fecha seleccionada'
      );
    }

    const duplicadoResult = await query<{ id: number }>(
      `SELECT id
       FROM asistencia
       WHERE voluntario_id = $1
         AND fecha = $2::date
       LIMIT 1`,
      [input.voluntarioId, input.fecha]
    );

    if (duplicadoResult.rows[0]) {
      throw new HttpError(
        409,
        'Ya existe un registro de asistencia para este voluntario en la fecha seleccionada'
      );
    }

    try {
      const inserted = await query<{
        id: number;
        voluntarioId: number;
        fecha: string;
        asistio: boolean;
      }>(
        `INSERT INTO asistencia (voluntario_id, fecha, asistio)
         VALUES ($1, $2::date, $3)
         RETURNING
           id,
           voluntario_id AS "voluntarioId",
           TO_CHAR(fecha, 'YYYY-MM-DD') AS "fecha",
           asistio`,
        [input.voluntarioId, input.fecha, input.asistio]
      );

      const row = inserted.rows[0]!;

      return {
        id: row.id,
        voluntarioId: row.voluntarioId,
        nombreCompleto: elig.nombreCompleto,
        carnetIdentidad: elig.carnetIdentidad,
        tipoVinculacion: elig.tipoVinculacion,
        fecha: row.fecha,
        asistio: row.asistio,
        estadoAsistencia: toEstadoTexto(row.asistio),
        diaSemana: elig.diaSemana,
        horaInicio: elig.horaInicio,
        horaFin: elig.horaFin,
      };
    } catch (error) {
      const code = getPgErrorCode(error);
      const pgMsg = getPgErrorMessage(error);

      if (code === '23505') {
        throw new HttpError(
          409,
          'Ya existe un registro de asistencia para este voluntario en la fecha seleccionada'
        );
      }

      if (code === 'P0001' || pgMsg.includes('horario vigente')) {
        throw new HttpError(
          400,
          'El voluntario no tiene asignado el día de la fecha en su horario vigente'
        );
      }

      throw error;
    }
  }

  public async actualizarAsistencia(
    asistenciaId: number,
    input: UpdateAsistenciaInput
  ): Promise<AsistenciaRegistro> {
    const updatedResult = await query<{
      id: number;
      voluntarioId: number;
      fecha: string;
      asistio: boolean;
    }>(
      `UPDATE asistencia
       SET asistio = $1
       WHERE id = $2
       RETURNING
         id,
         voluntario_id AS "voluntarioId",
         TO_CHAR(fecha, 'YYYY-MM-DD') AS "fecha",
         asistio`,
      [input.asistio, asistenciaId]
    );

    const updated = updatedResult.rows[0];
    if (!updated) {
      throw new HttpError(404, 'Registro de asistencia no encontrado');
    }

    const detalleResult = await query<{
      nombreCompleto: string;
      carnetIdentidad: string;
      tipoVinculacion: 'Voluntario' | 'Pasante';
      diaSemana: number | null;
      horaInicio: string | null;
      horaFin: string | null;
    }>(
      `SELECT
         v.nombre_completo AS "nombreCompleto",
         v.carnet_identidad AS "carnetIdentidad",
         v.tipo_vinculacion AS "tipoVinculacion",
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin"
       FROM voluntario v
       LEFT JOIN LATERAL (
         SELECT h2.dia_semana, h2.hora_inicio, h2.hora_fin
         FROM horario h2
         WHERE h2.voluntario_id = v.id
           AND h2.dia_semana = EXTRACT(ISODOW FROM $2::date)::smallint
           AND h2.fecha_desde <= $2::date
           AND (h2.fecha_hasta IS NULL OR h2.fecha_hasta >= $2::date)
         ORDER BY COALESCE(h2.numero_version, 1) DESC, h2.id DESC
         LIMIT 1
       ) h ON TRUE
       WHERE v.id = $1
       LIMIT 1`,
      [updated.voluntarioId, updated.fecha]
    );

    const info = detalleResult.rows[0]!;

    return {
      id: updated.id,
      voluntarioId: updated.voluntarioId,
      nombreCompleto: info.nombreCompleto,
      carnetIdentidad: info.carnetIdentidad,
      tipoVinculacion: info.tipoVinculacion,
      fecha: updated.fecha,
      asistio: updated.asistio,
      estadoAsistencia: toEstadoTexto(updated.asistio),
      diaSemana: info.diaSemana,
      horaInicio: info.horaInicio,
      horaFin: info.horaFin,
    };
  }
}

export const asistenciaService = new AsistenciaService();