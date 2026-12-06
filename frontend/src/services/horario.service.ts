import type {
  GetHorarioGeneralResponse,
  GetHorarioVoluntarioResponse,
  UpdateHorarioPayload,
  UpdateHorarioVoluntarioResponse,
} from '../types/horario';
import { apiRequest } from './api';

export const horarioService = {
  getHorariosGeneral(): Promise<GetHorarioGeneralResponse> {
    return apiRequest<GetHorarioGeneralResponse>('/horarios/general', {
      method: 'GET',
    });
  },

  getHorarioVoluntario(voluntarioId: number): Promise<GetHorarioVoluntarioResponse> {
    return apiRequest<GetHorarioVoluntarioResponse>(`/horarios/${voluntarioId}`, {
      method: 'GET',
    });
  },

  updateHorarioVoluntario(
    voluntarioId: number,
    payload: UpdateHorarioPayload
  ): Promise<UpdateHorarioVoluntarioResponse> {
    return apiRequest<UpdateHorarioVoluntarioResponse>(`/horarios/${voluntarioId}`, {
      method: 'PUT',
      body: payload,
    });
  },
};