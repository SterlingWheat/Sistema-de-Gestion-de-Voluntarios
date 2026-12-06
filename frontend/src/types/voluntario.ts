export type TipoVinculacion = 'Voluntario' | 'Pasante';

export type EstadoPeriodo = 'Activo' | 'Inactivo' | 'Finalizado';

export interface PeriodoVoluntariado {
  id: number;
  voluntarioId: number;
  fechaIngreso: string;
  fechaConclusion: string | null;
  estado: EstadoPeriodo;
}

export interface Voluntario {
  id: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion;
  entregoCertificadoNacimiento: boolean;
  firmoCodigoConducta: boolean;
  periodoId: number | null;
  fechaIngreso: string | null;
  fechaConclusion: string | null;
  estadoPeriodo: EstadoPeriodo | null;
}

export interface VoluntarioDetalle extends Voluntario {
  periodos: PeriodoVoluntariado[];
}

export interface CreateVoluntarioPayload {
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion;
  fechaIngreso?: string;
  fechaConclusion?: string | null;
  entregoCertificadoNacimiento?: boolean;
  firmoCodigoConducta?: boolean;
}

export interface UpdateVoluntarioPayload {
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion;
  entregoCertificadoNacimiento?: boolean;
  firmoCodigoConducta?: boolean;
}

export interface UpdateVoluntarioDocumentacionPayload {
  entregoCertificadoNacimiento: boolean;
  firmoCodigoConducta: boolean;
}

export interface UpdateVoluntarioEstadoPayload {
  estado: EstadoPeriodo;
  fechaConclusion?: string | null;
}

export interface ReactivarVoluntarioPayload {
  fechaIngreso?: string;
}

export interface ListVoluntariosParams {
  q?: string;
  tipoVinculacion?: TipoVinculacion | '';
  estado?: EstadoPeriodo | '';
}

export interface ListVoluntariosResponse {
  voluntarios: Voluntario[];
}

export interface GetVoluntarioResponse {
  voluntario: VoluntarioDetalle;
}

export interface CreateVoluntarioResponse {
  message: string;
  voluntario: VoluntarioDetalle;
}

export interface UpdateVoluntarioResponse {
  message: string;
  voluntario: VoluntarioDetalle;
}

export interface UpdateVoluntarioDocumentacionResponse {
  message: string;
  voluntario: VoluntarioDetalle;
}

export interface UpdateVoluntarioEstadoResponse {
  message: string;
  voluntario: VoluntarioDetalle;
}

export interface ReactivarVoluntarioResponse {
  message: string;
  voluntario: VoluntarioDetalle;
}