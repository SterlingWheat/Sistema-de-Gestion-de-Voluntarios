import type { DashboardKpisResponse } from '../types/dashboard';
import { apiRequest } from './api';

export const dashboardService = {
  getKpis(fecha?: string): Promise<DashboardKpisResponse> {
    const cleanFecha = fecha?.trim();
    const queryString = cleanFecha ? `?fecha=${encodeURIComponent(cleanFecha)}` : '';
    return apiRequest<DashboardKpisResponse>(`/dashboard/kpis${queryString}`, {
      method: 'GET',
    });
  },
};