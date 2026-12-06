import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { ApiClientError, configureAuthTokenProvider } from '../services/api';
import { authService } from '../services/auth.service';
import type {
  Administrador,
  LoginPayload,
  RegisterAdminPayload,
  UpdateAdminPayload,
} from '../types/auth';

const TOKEN_STORAGE_KEY = 'amandita_admin_token';
const ADMIN_STORAGE_KEY = 'amandita_admin_data';

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readStoredAdmin(): Administrador | null {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Administrador;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(readStoredToken());
  const admin = ref<Administrador | null>(readStoredAdmin());
  const loading = ref<boolean>(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string[]> | null>(null);

  const isAuthenticated = computed<boolean>(() => Boolean(token.value));
  const adminDisplayName = computed<string>(() => admin.value?.nombreCompleto ?? 'Administrador');
  const adminCargo = computed<string>(() => admin.value?.cargo ?? '');

  configureAuthTokenProvider(() => token.value);

  function persistSession(nextToken: string, nextAdmin: Administrador): void {
    token.value = nextToken;
    admin.value = nextAdmin;
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(nextAdmin));
    } catch {
      // Ignorar errores de cuota/almacenamiento no disponible
    }
  }

  function syncCurrentAdminProfile(updated: Administrador): void {
    if (admin.value && admin.value.id === updated.id) {
      admin.value = updated;
      try {
        localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignorar errores de almacenamiento
      }
    }
  }

  function clearSession(): void {
    token.value = null;
    admin.value = null;
    errorMessage.value = null;
    fieldErrors.value = null;
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(ADMIN_STORAGE_KEY);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  async function login(payload: LoginPayload): Promise<boolean> {
    loading.value = true;
    errorMessage.value = null;
    fieldErrors.value = null;

    try {
      const response = await authService.login(payload);
      persistSession(response.token, response.admin);
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'Ocurrió un error inesperado al iniciar sesión.';
      }
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function hydrateSession(): Promise<boolean> {
    if (!token.value) {
      return false;
    }

    try {
      const response = await authService.me();
      admin.value = response.admin;
      try {
        localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(response.admin));
      } catch {
        // Ignorar errores de almacenamiento
      }
      return true;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        clearSession();
      }
      return false;
    }
  }

  async function logout(): Promise<void> {
    loading.value = true;
    try {
      if (token.value) {
        await authService.logout();
      }
    } catch {
      // Aunque el token haya expirado o el servidor no responda, limpiamos la sesión local
    } finally {
      clearSession();
      loading.value = false;
    }
  }

  function forceLogout(): void {
    clearSession();
  }

  async function registerAdmin(payload: RegisterAdminPayload): Promise<Administrador | null> {
    loading.value = true;
    errorMessage.value = null;
    fieldErrors.value = null;

    try {
      const response = await authService.registerAdmin(payload);
      return response.admin;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo registrar al administrador.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateAdmin(
    id: number,
    payload: UpdateAdminPayload
  ): Promise<Administrador | null> {
    loading.value = true;
    errorMessage.value = null;
    fieldErrors.value = null;

    try {
      const response = await authService.updateAdmin(id, payload);
      syncCurrentAdminProfile(response.admin);
      return response.admin;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo actualizar el administrador.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateAdminStatus(
    id: number,
    activo: boolean
  ): Promise<Administrador | null> {
    loading.value = true;
    errorMessage.value = null;

    try {
      const response = await authService.updateAdminStatus(id, { activo });
      syncCurrentAdminProfile(response.admin);
      return response.admin;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
      } else {
        errorMessage.value = 'No se pudo cambiar el estado del administrador.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  return {
    token,
    admin,
    loading,
    errorMessage,
    fieldErrors,
    isAuthenticated,
    adminDisplayName,
    adminCargo,
    login,
    hydrateSession,
    logout,
    forceLogout,
    registerAdmin,
    updateAdmin,
    updateAdminStatus,
  };
});