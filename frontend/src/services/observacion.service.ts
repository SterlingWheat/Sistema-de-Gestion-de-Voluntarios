import type {
  ActualizarObservacionPayload,
  ActualizarObservacionResponse,
  CrearObservacionPayload,
  CrearObservacionResponse,
  EliminarObservacionResponse,
  GetObservacionResponse,
  HistorialObservacionesVoluntarioResponse,
  ListObservacionesParams,
  ListObservacionesResponse,
} from '../types/observacion';
import { apiRequest } from './api';

function buildQueryString(params?: ListObservacionesParams): string {
  if (!params) return '';

  const searchParams = new URLSearchParams();

  if (typeof params.voluntarioId === 'number' && params.voluntarioId > 0) {
    searchParams.set('voluntarioId', String(params.voluntarioId));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const observacionService = {
  listObservaciones(params?: ListObservacionesParams): Promise<ListObservacionesResponse> {
    const queryString = buildQueryString(params);
    return apiRequest<ListObservacionesResponse>(`/observaciones${queryString}`, {
      method: 'GET',
    });
  },

  getHistorialVoluntario(
    voluntarioId: number
  ): Promise<HistorialObservacionesVoluntarioResponse> {
    return apiRequest<HistorialObservacionesVoluntarioResponse>(
      `/observaciones/voluntario/${voluntarioId}`,
      {
        method: 'GET',
      }
    );
  },

  getObservacion(id: number): Promise<GetObservacionResponse> {
    return apiRequest<GetObservacionResponse>(`/observaciones/${id}`, {
      method: 'GET',
    });
  },

  crearObservacion(payload: CrearObservacionPayload): Promise<CrearObservacionResponse> {
    return apiRequest<CrearObservacionResponse>('/observaciones', {
      method: 'POST',
      body: payload,
    });
  },

  actualizarObservacion(
    id: number,
    payload: ActualizarObservacionPayload
  ): Promise<ActualizarObservacionResponse> {
    return apiRequest<ActualizarObservacionResponse>(`/observaciones/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  eliminarObservacion(id: number): Promise<EliminarObservacionResponse> {
    return apiRequest<EliminarObservacionResponse>(`/observaciones/${id}`, {
      method: 'DELETE',
    });
  },
};