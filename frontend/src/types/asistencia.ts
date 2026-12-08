import type { TipoVinculacion } from './voluntario';

export type EstadoAsistenciaTexto = 'Presente' | 'Ausente';

export type EstadoAsistenciaDiario = EstadoAsistenciaTexto | 'Pendiente';

export interface AsistenciaRegistro {
  id: number;
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  tipoVinculacion: TipoVinculacion;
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
  tipoVinculacion: TipoVinculacion;
  periodoId: number;
  fechaIngreso: string;
  fechaConclusion: string | null;
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
  asistenciaId: number | null;
  asistio: boolean | null;
  estadoAsistencia: EstadoAsistenciaDiario;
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

export interface RegistrarAsistenciaPayload {
  voluntarioId: number;
  fecha: string;
  asistio: boolean;
}

export interface ActualizarAsistenciaPayload {
  asistio: boolean;
}

export interface ListAsistenciasParams {
  fecha?: string;
  voluntarioId?: number | '';
}

export interface ListAsistenciasResponse {
  asistencias: AsistenciaRegistro[];
}

export interface RegistrarAsistenciaResponse {
  message: string;
  asistencia: AsistenciaRegistro;
}

export interface ActualizarAsistenciaResponse {
  message: string;
  asistencia: AsistenciaRegistro;
}