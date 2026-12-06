export type DiaSemanaNumero = 1 | 2 | 3 | 4 | 5 | 6;

export interface HorarioDia {
  diaSemana: DiaSemanaNumero;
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

export interface UpdateHorarioPayload {
  dias: HorarioDia[];
}

export interface GetHorarioGeneralResponse {
  horarios: HorarioGeneralItem[];
}

export interface GetHorarioVoluntarioResponse {
  horario: VoluntarioHorarioIndividual;
}

export interface UpdateHorarioVoluntarioResponse {
  message: string;
  horario: VoluntarioHorarioIndividual;
}