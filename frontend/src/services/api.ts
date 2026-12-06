const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:3000/api';

const DEFAULT_TIMEOUT_MS = 15000;

export const AUTH_UNAUTHORIZED_EVENT = 'amandita:auth-unauthorized';

export interface ApiErrorPayload {
  message?: string;
  errors?: Record<string, string[]>;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly errors?: Record<string, string[]>;

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
    Object.setPrototypeOf(this, ApiClientError.prototype);
  }
}

let getAuthToken: () => string | null = () => null;

export function configureAuthTokenProvider(provider: () => string | null): void {
  getAuthToken = provider;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  skipAuth?: boolean;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    skipAuth = false,
  } = options;

  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (!skipAuth) {
    const token = getAuthToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  try {
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    let payload: ApiErrorPayload | null = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = (await response.json()) as ApiErrorPayload;
    }

    if (!response.ok) {
      if (response.status === 401 && !skipAuth && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
      }

      throw new ApiClientError(
        response.status,
        payload?.message || `Error HTTP ${response.status}`,
        payload?.errors
      );
    }

    return (payload ?? ({} as T)) as T;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError(
        408,
        'La conexión tardó demasiado. El servidor o la base de datos podrían estar iniciando; intenta nuevamente.'
      );
    }

    throw new ApiClientError(
      0,
      'No se pudo conectar con el servidor. Verifica tu conexión a internet.'
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}