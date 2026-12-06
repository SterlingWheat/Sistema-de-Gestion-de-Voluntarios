import type {
  CreateVoluntarioPayload,
  CreateVoluntarioResponse,
  GetVoluntarioResponse,
  ListVoluntariosParams,
  ListVoluntariosResponse,
  UpdateVoluntarioDocumentacionPayload,
  UpdateVoluntarioDocumentacionResponse,
  UpdateVoluntarioPayload,
  UpdateVoluntarioResponse,
} from '../types/voluntario';
import { apiRequest } from './api';

function buildQueryString(params?: ListVoluntariosParams): string {
  if (!params) return '';

  const searchParams = new URLSearchParams();

  if (params.q && params.q.trim().length > 0) {
    searchParams.set('q', params.q.trim());
  }

  if (params.tipoVinculacion) {
    searchParams.set('tipoVinculacion', params.tipoVinculacion);
  }

  if (params.estado) {
    searchParams.set('estado', params.estado);
  }

  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const voluntarioService = {
  listVoluntarios(params?: ListVoluntariosParams): Promise<ListVoluntariosResponse> {
    const queryString = buildQueryString(params);
    return apiRequest<ListVoluntariosResponse>(`/voluntarios${queryString}`, {
      method: 'GET',
    });
  },

  getVoluntario(id: number): Promise<GetVoluntarioResponse> {
    return apiRequest<GetVoluntarioResponse>(`/voluntarios/${id}`, {
      method: 'GET',
    });
  },

  createVoluntario(payload: CreateVoluntarioPayload): Promise<CreateVoluntarioResponse> {
    return apiRequest<CreateVoluntarioResponse>('/voluntarios', {
      method: 'POST',
      body: payload,
    });
  },

  updateVoluntario(
    id: number,
    payload: UpdateVoluntarioPayload
  ): Promise<UpdateVoluntarioResponse> {
    return apiRequest<UpdateVoluntarioResponse>(`/voluntarios/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  updateDocumentacion(
    id: number,
    payload: UpdateVoluntarioDocumentacionPayload
  ): Promise<UpdateVoluntarioDocumentacionResponse> {
    return apiRequest<UpdateVoluntarioDocumentacionResponse>(`/voluntarios/${id}/documentacion`, {
      method: 'PATCH',
      body: payload,
    });
  },
};