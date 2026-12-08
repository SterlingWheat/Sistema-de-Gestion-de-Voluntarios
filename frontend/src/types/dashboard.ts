import type { EstadoPeriodo, ListVoluntariosParams, TipoVinculacion } from './voluntario';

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

export type ReporteVoluntariosParams = ListVoluntariosParams;

export type FormatoReporte = 'excel' | 'pdf';