export interface Administrador {
  id: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  usuario: string;
  cargo: string; // Dato informativo; no otorga ni restringe permisos
  activo: boolean;
}

export interface LoginPayload {
  usuario: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  admin: Administrador;
}

export interface RegisterAdminPayload {
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  usuario: string;
  password: string;
  cargo: string;
}

export interface RegisterAdminResponse {
  message: string;
  admin: Administrador;
}

export interface UpdateAdminPayload {
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  usuario: string;
  cargo: string;
  password?: string;
}

export interface UpdateAdminResponse {
  message: string;
  admin: Administrador;
}

export interface UpdateAdminStatusPayload {
  activo: boolean;
}

export interface UpdateAdminStatusResponse {
  message: string;
  admin: Administrador;
}

export interface GetAdminResponse {
  admin: Administrador;
}

export interface MeResponse {
  admin: Administrador;
}

export interface ListAdminsResponse {
  administradores: Administrador[];
}