import { z } from 'zod';
import { pool, query } from '../config/db';
import { HttpError } from '../middlewares/error.middleware';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const horarioDiaSchema = z
  .object({
    diaSemana: z.number().int().min(1).max(6, 'El día de la semana debe ser de Lunes (1) a Sábado (6)'),
    horaInicio: z.string().regex(timeRegex, 'Formato de hora de inicio inválido (HH:mm)'),
    horaFin: z.string().regex(timeRegex, 'Formato de hora de fin inválido (HH:mm)'),
  })
  .superRefine((data, ctx) => {
    if (data.horaInicio >= data.horaFin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['horaFin'],
        message: 'La hora de inicio debe ser anterior a la hora de fin',
      });
    }
  });

export const updateHorarioSchema = z.object({
  dias: z
    .array(horarioDiaSchema)
    .min(1, 'Debes seleccionar al menos un día de la semana')
    .refine(
      (dias) => {
        const uniqueDays = new Set(dias.map((d) => d.diaSemana));
        return uniqueDays.size === dias.length;
      },
      {
        message: 'No puede haber días duplicados en el horario',
      }
    ),
});

export type UpdateHorarioInput = z.infer<typeof updateHorarioSchema>;

export interface HorarioDia {
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
}

export interface HorarioHistorial extends HorarioDia {
  fechaDesde: string;
  fechaHasta: string | null;
  numeroVersion: number;
  esVigente?: boolean;
  periodoId?: number | null;
  fechaIngresoPeriodo?: string | null;
  fechaConclusionPeriodo?: string | null;
  estadoPeriodo?: string | null;
}

export interface VersionHorarioHistorica {
  version: number;
  etiqueta: string;
  fechaDesde: string;
  fechaHasta: string | null;
  esVigente?: boolean;
  dias: HorarioDia[];
}

export interface PeriodoHistorialHorario {
  periodoId: number | null;
  fechaIngreso: string | null;
  fechaConclusion: string | null;
  estado: string | null;
  cambios: HorarioHistorial[];
  versionesHorario: VersionHorarioHistorica[];
}

export interface VoluntarioHorarioIndividual {
  activos: HorarioDia[];
  historial: HorarioHistorial[];
  historialPorPeriodo?: PeriodoHistorialHorario[];
}

export interface HorarioGeneralItem {
  voluntarioId: number;
  nombreCompleto: string;
  dias: HorarioDia[];
}

function calcularHoras(horaInicio: string, horaFin: string): number {
  const [hIni, mIni] = horaInicio.split(':').map(Number);
  const [hFin, mFin] = horaFin.split(':').map(Number);
  const minutosTotales = hFin! * 60 + mFin! - (hIni! * 60 + mIni!);
  return Number((minutosTotales / 60).toFixed(1));
}

function normalizarDiasOrdenados(dias: HorarioDia[]): HorarioDia[] {
  return [...dias]
    .sort((a, b) => a.diaSemana - b.diaSemana)
    .map((d) => ({
      diaSemana: d.diaSemana,
      horaInicio: d.horaInicio,
      horaFin: d.horaFin,
    }));
}

function sonHorariosIguales(a: HorarioDia[], b: HorarioDia[]): boolean {
  const normA = normalizarDiasOrdenados(a);
  const normB = normalizarDiasOrdenados(b);
  if (normA.length !== normB.length) return false;
  for (let i = 0; i < normA.length; i++) {
    if (
      normA[i]!.diaSemana !== normB[i]!.diaSemana ||
      normA[i]!.horaInicio !== normB[i]!.horaInicio ||
      normA[i]!.horaFin !== normB[i]!.horaFin
    ) {
      return false;
    }
  }
  return true;
}

function agruparHistorialPorPeriodo(historial: HorarioHistorial[]): PeriodoHistorialHorario[] {
  const grupos = new Map<string, PeriodoHistorialHorario>();

  for (const item of historial) {
    const key =
      item.periodoId !== null && item.periodoId !== undefined
        ? `periodo-${item.periodoId}`
        : `sin-periodo-${item.fechaIngresoPeriodo ?? 'na'}-${item.fechaConclusionPeriodo ?? 'na'}`;

    if (!grupos.has(key)) {
      grupos.set(key, {
        periodoId: item.periodoId ?? null,
        fechaIngreso: item.fechaIngresoPeriodo ?? null,
        fechaConclusion: item.fechaConclusionPeriodo ?? null,
        estado: item.estadoPeriodo ?? null,
        cambios: [],
        versionesHorario: [],
      });
    }
    grupos.get(key)!.cambios.push(item);
  }

  return Array.from(grupos.values()).map((grupo) => {
    const versionMap = new Map<number, VersionHorarioHistorica>();

    for (const c of grupo.cambios) {
      if (!versionMap.has(c.numeroVersion)) {
        versionMap.set(c.numeroVersion, {
          version: c.numeroVersion,
          etiqueta: `Horario ${c.numeroVersion}`,
          fechaDesde: c.fechaDesde,
          fechaHasta: c.esVigente ? null : c.fechaHasta,
          esVigente: Boolean(c.esVigente),
          dias: [],
        });
      }
      const ver = versionMap.get(c.numeroVersion)!;
      if (c.esVigente) {
        ver.esVigente = true;
        ver.fechaHasta = null;
      }
      ver.dias.push({
        diaSemana: c.diaSemana,
        horaInicio: c.horaInicio,
        horaFin: c.horaFin,
      });
    }

    return {
      ...grupo,
      versionesHorario: Array.from(versionMap.values()).sort((a, b) => b.version - a.version),
    };
  });
}

export class HorarioService {
  public async getHorarioVoluntario(voluntarioId: number): Promise<VoluntarioHorarioIndividual> {
    const checkResult = await query<{ id: number }>(
      'SELECT id FROM voluntario WHERE id = $1',
      [voluntarioId]
    );

    if (checkResult.rowCount === 0) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    const activosResult = await query<HorarioDia>(
      `SELECT 
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin"
       FROM horario h
       LEFT JOIN periodo_voluntariado pv ON pv.id = h.periodo_voluntariado_id
       WHERE h.voluntario_id = $1
         AND h.fecha_hasta IS NULL
         AND (pv.id IS NULL OR pv.estado <> 'Finalizado')
       ORDER BY h.dia_semana`,
      [voluntarioId]
    );

    const historialResult = await query<HorarioHistorial>(
      `SELECT 
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin",
         TO_CHAR(h.fecha_desde, 'YYYY-MM-DD') AS "fechaDesde",
         CASE
           WHEN h.fecha_hasta IS NULL THEN NULL
           ELSE TO_CHAR(h.fecha_hasta, 'YYYY-MM-DD')
         END AS "fechaHasta",
         COALESCE(h.numero_version, 1) AS "numeroVersion",
         (h.fecha_hasta IS NULL AND (pv.id IS NULL OR pv.estado <> 'Finalizado')) AS "esVigente",
         pv.id AS "periodoId",
         TO_CHAR(pv.fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngresoPeriodo",
         TO_CHAR(pv.fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusionPeriodo",
         pv.estado AS "estadoPeriodo"
       FROM horario h
       LEFT JOIN periodo_voluntariado pv ON pv.id = h.periodo_voluntariado_id
       WHERE h.voluntario_id = $1
       ORDER BY pv.fecha_ingreso DESC NULLS LAST, pv.id DESC NULLS LAST, COALESCE(h.numero_version, 1) DESC, h.dia_semana`,
      [voluntarioId]
    );

    const historial = historialResult.rows;

    return {
      activos: activosResult.rows,
      historial,
      historialPorPeriodo: agruparHistorialPorPeriodo(historial),
    };
  }

  public async getHorariosActivosGeneral(): Promise<HorarioGeneralItem[]> {
    const result = await query<{
      voluntarioId: number;
      nombreCompleto: string;
      diaSemana: number;
      horaInicio: string;
      horaFin: string;
    }>(
      `SELECT 
         v.id AS "voluntarioId",
         v.nombre_completo AS "nombreCompleto",
         h.dia_semana AS "diaSemana",
         TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
         TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin"
       FROM voluntario v
       INNER JOIN periodo_voluntariado p ON p.voluntario_id = v.id AND p.estado = 'Activo'
       INNER JOIN horario h
         ON h.voluntario_id = v.id
        AND h.fecha_hasta IS NULL
        AND (h.periodo_voluntariado_id IS NULL OR h.periodo_voluntariado_id = p.id)
       ORDER BY v.nombre_completo, h.dia_semana`
    );

    const map = new Map<number, HorarioGeneralItem>();

    for (const row of result.rows) {
      if (!map.has(row.voluntarioId)) {
        map.set(row.voluntarioId, {
          voluntarioId: row.voluntarioId,
          nombreCompleto: row.nombreCompleto,
          dias: [],
        });
      }
      map.get(row.voluntarioId)!.dias.push({
        diaSemana: row.diaSemana,
        horaInicio: row.horaInicio,
        horaFin: row.horaFin,
      });
    }

    return Array.from(map.values());
  }

  public async updateHorarioVoluntario(
    voluntarioId: number,
    input: UpdateHorarioInput
  ): Promise<VoluntarioHorarioIndividual> {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const checkResult = await client.query(
        'SELECT id FROM voluntario WHERE id = $1',
        [voluntarioId]
      );

      if (checkResult.rowCount === 0) {
        throw new HttpError(404, 'Voluntario no encontrado');
      }

      const periodoResult = await client.query<{ id: number; estado: string }>(
        `SELECT id, estado
         FROM periodo_voluntariado
         WHERE voluntario_id = $1
         ORDER BY
           CASE WHEN estado <> 'Finalizado' THEN 0 ELSE 1 END,
           fecha_ingreso DESC,
           id DESC
         LIMIT 1`,
        [voluntarioId]
      );

      const periodoActual = periodoResult.rows[0] ?? null;
      const periodoId = periodoActual?.id ?? null;

      if (periodoActual?.estado === 'Finalizado') {
        throw new HttpError(
          400,
          'No se puede modificar el horario de un voluntario con periodo Finalizado. Reactívalo para crear un nuevo periodo'
        );
      }

      if (periodoActual?.estado === 'Inactivo') {
        throw new HttpError(
          400,
          'No se puede modificar el horario de un voluntario en estado Inactivo. El registro se encuentra en modo de solo lectura'
        );
      }

      const activosPreviosResult = await client.query<HorarioDia>(
        `SELECT
           dia_semana AS "diaSemana",
           TO_CHAR(hora_inicio, 'HH24:MI') AS "horaInicio",
           TO_CHAR(hora_fin, 'HH24:MI') AS "horaFin"
         FROM horario
         WHERE voluntario_id = $1
           AND fecha_hasta IS NULL
           AND ($2::int IS NULL OR periodo_voluntariado_id = $2::int)
         ORDER BY dia_semana`,
        [voluntarioId, periodoId]
      );

      if (
        activosPreviosResult.rows.length > 0 &&
        sonHorariosIguales(activosPreviosResult.rows, input.dias)
      ) {
        throw new HttpError(
          400,
          'No se detectaron cambios respecto al horario vigente actual'
        );
      }

      // 1. Obtener la versión actual máxima
      const versionResult = await client.query<{ maxVersion: number }>(
        `SELECT COALESCE(MAX(numero_version), 0) AS "maxVersion"
         FROM horario
         WHERE voluntario_id = $1`,
        [voluntarioId]
      );
      const nuevaVersion = Number(versionResult.rows[0]?.maxVersion ?? 0) + 1;

      // 2. Cerrar el horario vigente anterior asignando fecha_hasta = CURRENT_DATE
      await client.query(
        `UPDATE horario 
         SET fecha_hasta = CURRENT_DATE 
         WHERE voluntario_id = $1
           AND fecha_hasta IS NULL`,
        [voluntarioId]
      );

      // 3. Insertar la nueva versión activa (Horario X) sin fecha_hasta (vigente)
      for (const dia of input.dias) {
        const horasCalculadas = calcularHoras(dia.horaInicio, dia.horaFin);

        await client.query(
          `INSERT INTO horario (
             voluntario_id,
             periodo_voluntariado_id,
             dia_semana,
             horas,
             hora_inicio,
             hora_fin,
             fecha_desde,
             numero_version
           )
           VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE, $7)`,
          [
            voluntarioId,
            periodoId,
            dia.diaSemana,
            horasCalculadas,
            dia.horaInicio,
            dia.horaFin,
            nuevaVersion,
          ]
        );
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    return this.getHorarioVoluntario(voluntarioId);
  }
}

export const horarioService = new HorarioService();