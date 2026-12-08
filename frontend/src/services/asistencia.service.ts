import type {
  ActualizarAsistenciaPayload,
  ActualizarAsistenciaResponse,
  AsistenciaDiariaResponse,
  HistorialAsistenciaVoluntarioResponse,
  ListAsistenciasParams,
  ListAsistenciasResponse,
  RegistrarAsistenciaPayload,
  RegistrarAsistenciaResponse,
} from '../types/asistencia';
import { apiRequest } from './api';

function buildQueryString(params?: ListAsistenciasParams): string {
  if (!params) return '';

  const searchParams = new URLSearchParams();

  if (params.fecha && params.fecha.trim().length > 0) {
    searchParams.set('fecha', params.fecha.trim());
  }

  if (typeof params.voluntarioId === 'number' && params.voluntarioId > 0) {
    searchParams.set('voluntarioId', String(params.voluntarioId));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const asistenciaService = {
  getAsistenciaDiaria(fecha?: string): Promise<AsistenciaDiariaResponse> {
    const cleanFecha = fecha?.trim();
    const queryString = cleanFecha ? `?fecha=${encodeURIComponent(cleanFecha)}` : '';
    return apiRequest<AsistenciaDiariaResponse>(`/asistencias/diaria${queryString}`, {
      method: 'GET',
    });
  },

  listAsistencias(params?: ListAsistenciasParams): Promise<ListAsistenciasResponse> {
    const queryString = buildQueryString(params);
    return apiRequest<ListAsistenciasResponse>(`/asistencias${queryString}`, {
      method: 'GET',
    });
  },

  getHistorialVoluntario(
    voluntarioId: number,
    fecha?: string
  ): Promise<HistorialAsistenciaVoluntarioResponse> {
    const cleanFecha = fecha?.trim();
    const queryString = cleanFecha ? `?fecha=${encodeURIComponent(cleanFecha)}` : '';
    return apiRequest<HistorialAsistenciaVoluntarioResponse>(
      `/asistencias/voluntario/${voluntarioId}${queryString}`,
      {
        method: 'GET',
      }
    );
  },

  registrarAsistencia(
    payload: RegistrarAsistenciaPayload
  ): Promise<RegistrarAsistenciaResponse> {
    return apiRequest<RegistrarAsistenciaResponse>('/asistencias', {
      method: 'POST',
      body: payload,
    });
  },

  actualizarAsistencia(
    asistenciaId: number,
    payload: ActualizarAsistenciaPayload
  ): Promise<ActualizarAsistenciaResponse> {
    return apiRequest<ActualizarAsistenciaResponse>(`/asistencias/${asistenciaId}`, {
      method: 'PUT',
      body: payload,
    });
  },
};