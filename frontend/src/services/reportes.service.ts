import type { ReporteVoluntariosParams } from '../types/dashboard';
import { AUTH_UNAUTHORIZED_EVENT, ApiClientError } from './api';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:3000/api';

const TOKEN_STORAGE_KEY = 'amandita_admin_token';

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function buildReporteQueryString(params?: ReporteVoluntariosParams): string {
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

function extractFilenameFromHeader(disposition: string | null, fallbackName: string): string {
  if (!disposition) return fallbackName;
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;\s]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      // Continuar con coincidencia estándar
    }
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (plainMatch?.[1]?.trim()) {
    return plainMatch[1].trim();
  }
  return fallbackName;
}

export interface DescargarReporteResult {
  filename: string;
  size: number;
}

async function fetchReporteBlob(
  path: string,
  fallbackFilename: string,
  params?: ReporteVoluntariosParams
): Promise<DescargarReporteResult> {
  const queryString = buildReporteQueryString(params);
  const url = `${API_BASE_URL}${path}${queryString}`;
  const token = readToken();

  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers,
    });
  } catch {
    throw new ApiClientError(
      0,
      'No se pudo conectar con el servidor para generar el reporte. Verifica tu conexión.'
    );
  }

  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
    }

    let message = `Error HTTP ${response.status} al generar el reporte`;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        const errBody = (await response.json()) as { message?: string };
        if (errBody?.message) {
          message = errBody.message;
        }
      } catch {
        // Usar mensaje por defecto
      }
    }

    throw new ApiClientError(response.status, message);
  }

  const blob = await response.blob();
  const filename = extractFilenameFromHeader(
    response.headers.get('content-disposition'),
    fallbackFilename
  );

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => {
      window.URL.revokeObjectURL(objectUrl);
    }, 1000);
  }

  return {
    filename,
    size: blob.size,
  };
}

export const reportesService = {
  descargarVoluntariosExcel(params?: ReporteVoluntariosParams): Promise<DescargarReporteResult> {
    const today = new Date().toISOString().slice(0, 10);
    const suffix = params?.estado ? params.estado.toLowerCase() : 'general';
    return fetchReporteBlob(
      '/reportes/voluntarios/excel',
      `reporte_voluntarios_${suffix}_${today}.xlsx`,
      params
    );
  },

  descargarVoluntariosPdf(params?: ReporteVoluntariosParams): Promise<DescargarReporteResult> {
    const today = new Date().toISOString().slice(0, 10);
    const suffix = params?.estado ? params.estado.toLowerCase() : 'general';
    return fetchReporteBlob(
      '/reportes/voluntarios/pdf',
      `reporte_voluntarios_${suffix}_${today}.pdf`,
      params
    );
  },
};