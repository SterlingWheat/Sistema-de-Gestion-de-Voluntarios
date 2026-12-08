import type { TipoVinculacion } from './voluntario';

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

export interface CrearObservacionPayload {
  voluntarioId: number;
  fecha?: string;
  descripcion: string;
}

export interface ActualizarObservacionPayload {
  fecha?: string;
  descripcion: string;
}

export interface ListObservacionesParams {
  voluntarioId?: number | '';
}

export interface ListObservacionesResponse {
  observaciones: ObservacionRegistro[];
}

export interface GetObservacionResponse {
  observacion: ObservacionRegistro;
}

export interface CrearObservacionResponse {
  message: string;
  observacion: ObservacionRegistro;
}

export interface ActualizarObservacionResponse {
  message: string;
  observacion: ObservacionRegistro;
}

export interface EliminarObservacionResponse {
  message: string;
  observacion: ObservacionRegistro;
}