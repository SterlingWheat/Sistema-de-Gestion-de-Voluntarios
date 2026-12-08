import { query } from '../config/db';
import type { EstadoPeriodo, TipoVinculacion } from './voluntario.service';

export interface ProximaJornadaItem {
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  tipoVinculacion: TipoVinculacion;
  diaSemana: number;
  diaNombre: string;
  fechaProgramada: string;
  esHoy: boolean;
  horaInicio: string;
  horaFin: string;
  horas: number;
}

export interface VoluntarioDocumentacionPendienteItem {
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  tipoVinculacion: TipoVinculacion;
  estadoPeriodo: EstadoPeriodo | null;
  entregoCertificadoNacimiento: boolean;
  firmoCodigoConducta: boolean;
  pendientes: string[];
}

export interface DashboardKpisResponse {
  fechaReferencia: string;
  resumenVoluntarios: {
    totalRegistrados: number;
    activos: number;
    inactivos: number;
    finalizados: number;
    sinPeriodo: number;
  };
  asistenciaDia: {
    fecha: string;
    totalAsistencias: number;
    totalAusencias: number;
    totalRegistradosDia: number;
  };
  proximasJornadas: {
    total: number;
    jornadas: ProximaJornadaItem[];
  };
  documentacionPendiente: {
    totalVoluntariosPendientes: number;
    sinCopiaCarnet: number;
    sinCodigoConducta: number;
    voluntarios: VoluntarioDocumentacionPendienteItem[];
  };
}

const DIAS_SEMANA_NOMBRES: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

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

export class DashboardService {
  public async getDashboardKpis(fechaParam?: string): Promise<DashboardKpisResponse> {
    const fechaReferencia = fechaParam ?? getLocalTodayIso();

    const [voluntariosRes, asistenciaRes, jornadasRes, docPendienteRes] = await Promise.all([
      query<{
        totalRegistrados: string;
        activos: string;
        inactivos: string;
        finalizados: string;
        sinPeriodo: string;
      }>(
        `WITH estado_actual AS (
           SELECT
             v.id AS voluntario_id,
             p.estado AS estado_periodo
           FROM voluntario v
           LEFT JOIN LATERAL (
             SELECT pv.estado
             FROM periodo_voluntariado pv
             WHERE pv.voluntario_id = v.id
             ORDER BY
               CASE WHEN pv.estado <> 'Finalizado' THEN 0 ELSE 1 END,
               pv.fecha_ingreso DESC,
               pv.id DESC
             LIMIT 1
           ) p ON TRUE
         )
         SELECT
           COUNT(*)::text AS "totalRegistrados",
           COUNT(*) FILTER (WHERE estado_periodo = 'Activo')::text AS "activos",
           COUNT(*) FILTER (WHERE estado_periodo = 'Inactivo')::text AS "inactivos",
           COUNT(*) FILTER (WHERE estado_periodo = 'Finalizado')::text AS "finalizados",
           COUNT(*) FILTER (WHERE estado_periodo IS NULL)::text AS "sinPeriodo"
         FROM estado_actual`
      ),

      query<{
        totalAsistencias: string;
        totalAusencias: string;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE asistio IS TRUE)::text AS "totalAsistencias",
           COUNT(*) FILTER (WHERE asistio IS FALSE)::text AS "totalAusencias"
         FROM asistencia
         WHERE fecha = $1::date`,
        [fechaReferencia]
      ),

      query<{
        voluntarioId: number;
        nombreCompleto: string;
        carnetIdentidad: string;
        tipoVinculacion: TipoVinculacion;
        diaSemana: number;
        fechaProgramada: string;
        esHoy: boolean;
        horaInicio: string;
        horaFin: string;
        horas: string | number;
      }>(
        `WITH dias_ventana AS (
           SELECT
             gs::date AS fecha_prog,
             EXTRACT(ISODOW FROM gs::date)::smallint AS dia_iso,
             (gs::date = $1::date) AS es_hoy
           FROM generate_series($1::date, ($1::date + INTERVAL '6 days')::date, '1 day'::interval) AS gs
           WHERE EXTRACT(ISODOW FROM gs::date) BETWEEN 1 AND 6
         ),
         jornadas_candidatas AS (
           SELECT DISTINCT ON (dw.fecha_prog, v.id)
             v.id AS "voluntarioId",
             v.nombre_completo AS "nombreCompleto",
             v.carnet_identidad AS "carnetIdentidad",
             v.tipo_vinculacion AS "tipoVinculacion",
             h.dia_semana AS "diaSemana",
             TO_CHAR(dw.fecha_prog, 'YYYY-MM-DD') AS "fechaProgramada",
             dw.es_hoy AS "esHoy",
             TO_CHAR(h.hora_inicio, 'HH24:MI') AS "horaInicio",
             TO_CHAR(h.hora_fin, 'HH24:MI') AS "horaFin",
             h.horas AS "horas"
           FROM dias_ventana dw
           INNER JOIN horario h
             ON h.dia_semana = dw.dia_iso
            AND h.fecha_desde <= dw.fecha_prog
            AND (h.fecha_hasta IS NULL OR h.fecha_hasta >= dw.fecha_prog)
           INNER JOIN voluntario v
             ON v.id = h.voluntario_id
           INNER JOIN periodo_voluntariado pv
             ON pv.voluntario_id = v.id
            AND pv.estado = 'Activo'
            AND pv.fecha_ingreso <= dw.fecha_prog
            AND (pv.fecha_conclusion IS NULL OR pv.fecha_conclusion >= dw.fecha_prog)
            AND (h.periodo_voluntariado_id IS NULL OR h.periodo_voluntariado_id = pv.id)
           ORDER BY
             dw.fecha_prog,
             v.id,
             COALESCE(h.numero_version, 1) DESC,
             h.id DESC
         )
         SELECT *
         FROM jornadas_candidatas
         ORDER BY "fechaProgramada" ASC, "horaInicio" ASC, "nombreCompleto" ASC`,
        [fechaReferencia]
      ),

      query<{
        voluntarioId: number;
        nombreCompleto: string;
        carnetIdentidad: string;
        tipoVinculacion: TipoVinculacion;
        estadoPeriodo: EstadoPeriodo | null;
        entregoCertificadoNacimiento: boolean;
        firmoCodigoConducta: boolean;
      }>(
        `SELECT
           v.id AS "voluntarioId",
           v.nombre_completo AS "nombreCompleto",
           v.carnet_identidad AS "carnetIdentidad",
           v.tipo_vinculacion AS "tipoVinculacion",
           p.estado AS "estadoPeriodo",
           v.entrego_certificado_nacimiento AS "entregoCertificadoNacimiento",
           v.firmo_codigo_conducta AS "firmoCodigoConducta"
         FROM voluntario v
         LEFT JOIN LATERAL (
           SELECT pv.estado
           FROM periodo_voluntariado pv
           WHERE pv.voluntario_id = v.id
           ORDER BY
             CASE WHEN pv.estado <> 'Finalizado' THEN 0 ELSE 1 END,
             pv.fecha_ingreso DESC,
             pv.id DESC
           LIMIT 1
         ) p ON TRUE
         WHERE (p.estado IS NULL OR p.estado <> 'Finalizado')
           AND (
             v.entrego_certificado_nacimiento IS FALSE
             OR v.firmo_codigo_conducta IS FALSE
           )
         ORDER BY v.nombre_completo ASC, v.id ASC`
      ),
    ]);

    const volCounts = voluntariosRes.rows[0] ?? {
      totalRegistrados: '0',
      activos: '0',
      inactivos: '0',
      finalizados: '0',
      sinPeriodo: '0',
    };

    const asistCounts = asistenciaRes.rows[0] ?? {
      totalAsistencias: '0',
      totalAusencias: '0',
    };

    const totalAsistencias = Number(asistCounts.totalAsistencias) || 0;
    const totalAusencias = Number(asistCounts.totalAusencias) || 0;

    const jornadas: ProximaJornadaItem[] = jornadasRes.rows.map((row) => ({
      voluntarioId: row.voluntarioId,
      nombreCompleto: row.nombreCompleto,
      carnetIdentidad: row.carnetIdentidad,
      tipoVinculacion: row.tipoVinculacion,
      diaSemana: row.diaSemana,
      diaNombre: DIAS_SEMANA_NOMBRES[row.diaSemana] ?? `Día ${row.diaSemana}`,
      fechaProgramada: row.fechaProgramada,
      esHoy: Boolean(row.esHoy),
      horaInicio: row.horaInicio,
      horaFin: row.horaFin,
      horas: Number(row.horas) || 0,
    }));

    let sinCopiaCarnet = 0;
    let sinCodigoConducta = 0;

    const voluntariosPendientes: VoluntarioDocumentacionPendienteItem[] = docPendienteRes.rows.map(
      (row) => {
        const pendientes: string[] = [];
        if (!row.entregoCertificadoNacimiento) {
          sinCopiaCarnet += 1;
          pendientes.push('Copia de carnet de identidad');
        }
        if (!row.firmoCodigoConducta) {
          sinCodigoConducta += 1;
          pendientes.push('Código de conducta');
        }

        return {
          voluntarioId: row.voluntarioId,
          nombreCompleto: row.nombreCompleto,
          carnetIdentidad: row.carnetIdentidad,
          tipoVinculacion: row.tipoVinculacion,
          estadoPeriodo: row.estadoPeriodo,
          entregoCertificadoNacimiento: row.entregoCertificadoNacimiento,
          firmoCodigoConducta: row.firmoCodigoConducta,
          pendientes,
        };
      }
    );

    return {
      fechaReferencia,
      resumenVoluntarios: {
        totalRegistrados: Number(volCounts.totalRegistrados) || 0,
        activos: Number(volCounts.activos) || 0,
        inactivos: Number(volCounts.inactivos) || 0,
        finalizados: Number(volCounts.finalizados) || 0,
        sinPeriodo: Number(volCounts.sinPeriodo) || 0,
      },
      asistenciaDia: {
        fecha: fechaReferencia,
        totalAsistencias,
        totalAusencias,
        totalRegistradosDia: totalAsistencias + totalAusencias,
      },
      proximasJornadas: {
        total: jornadas.length,
        jornadas,
      },
      documentacionPendiente: {
        totalVoluntariosPendientes: voluntariosPendientes.length,
        sinCopiaCarnet,
        sinCodigoConducta,
        voluntarios: voluntariosPendientes,
      },
    };
  }
}

export const dashboardService = new DashboardService();