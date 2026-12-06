import type {
  GetAdminResponse,
  ListAdminsResponse,
  LoginPayload,
  LoginResponse,
  MeResponse,
  RegisterAdminPayload,
  RegisterAdminResponse,
  UpdateAdminPayload,
  UpdateAdminResponse,
  UpdateAdminStatusPayload,
  UpdateAdminStatusResponse,
} from '../types/auth';
import { apiRequest } from './api';

export const authService = {
  login(payload: LoginPayload): Promise<LoginResponse> {
    return apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  me(): Promise<MeResponse> {
    return apiRequest<MeResponse>('/auth/me', {
      method: 'GET',
    });
  },

  logout(): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },

  registerAdmin(payload: RegisterAdminPayload): Promise<RegisterAdminResponse> {
    return apiRequest<RegisterAdminResponse>('/auth/register', {
      method: 'POST',
      body: payload,
    });
  },

  listAdmins(): Promise<ListAdminsResponse> {
    return apiRequest<ListAdminsResponse>('/auth/administradores', {
      method: 'GET',
    });
  },

  getAdmin(id: number): Promise<GetAdminResponse> {
    return apiRequest<GetAdminResponse>(`/auth/administradores/${id}`, {
      method: 'GET',
    });
  },

  updateAdmin(id: number, payload: UpdateAdminPayload): Promise<UpdateAdminResponse> {
    return apiRequest<UpdateAdminResponse>(`/auth/administradores/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  updateAdminStatus(
    id: number,
    payload: UpdateAdminStatusPayload
  ): Promise<UpdateAdminStatusResponse> {
    return apiRequest<UpdateAdminStatusResponse>(`/auth/administradores/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    });
  },
};