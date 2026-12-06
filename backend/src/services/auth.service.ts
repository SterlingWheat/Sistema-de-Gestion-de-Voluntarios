import jwt, { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { query } from '../config/db';
import { env } from '../config/env';
import { HttpError } from '../middlewares/error.middleware';

export const loginSchema = z.object({
  usuario: z
    .string({ required_error: 'El usuario es obligatorio' })
    .trim()
    .min(1, 'El usuario es obligatorio')
    .max(50, 'El usuario no puede exceder 50 caracteres'),
  password: z
    .string({ required_error: 'La contraseña es obligatoria' })
    .min(1, 'La contraseña es obligatoria'),
});

export const registerAdminSchema = z.object({
  nombreCompleto: z
    .string({ required_error: 'El nombre completo es obligatorio' })
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres')
    .max(150, 'El nombre completo no puede exceder 150 caracteres'),
  carnetIdentidad: z
    .string({ required_error: 'El carnet de identidad es obligatorio' })
    .trim()
    .min(4, 'El carnet de identidad debe tener al menos 4 caracteres')
    .max(20, 'El carnet de identidad no puede exceder 20 caracteres'),
  celular: z
    .string({ required_error: 'El número de celular es obligatorio' })
    .trim()
    .min(7, 'El número de celular debe tener al menos 7 dígitos')
    .max(15, 'El número de celular no puede exceder 15 caracteres'),
  usuario: z
    .string({ required_error: 'El usuario es obligatorio' })
    .trim()
    .min(3, 'El usuario debe tener al menos 3 caracteres')
    .max(50, 'El usuario no puede exceder 50 caracteres')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'El usuario solo puede contener letras, números, puntos, guiones y guiones bajos'
    ),
  password: z
    .string({ required_error: 'La contraseña es obligatoria' })
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(100, 'La contraseña no puede exceder 100 caracteres'),
  cargo: z
    .string({ required_error: 'El cargo es obligatorio' })
    .trim()
    .min(2, 'El cargo debe tener al menos 2 caracteres')
    .max(100, 'El cargo no puede exceder 100 caracteres'),
});

export const updateAdminSchema = z.object({
  nombreCompleto: z
    .string({ required_error: 'El nombre completo es obligatorio' })
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres')
    .max(150, 'El nombre completo no puede exceder 150 caracteres'),
  carnetIdentidad: z
    .string({ required_error: 'El carnet de identidad es obligatorio' })
    .trim()
    .min(4, 'El carnet de identidad debe tener al menos 4 caracteres')
    .max(20, 'El carnet de identidad no puede exceder 20 caracteres'),
  celular: z
    .string({ required_error: 'El número de celular es obligatorio' })
    .trim()
    .min(7, 'El número de celular debe tener al menos 7 dígitos')
    .max(15, 'El número de celular no puede exceder 15 caracteres'),
  usuario: z
    .string({ required_error: 'El usuario es obligatorio' })
    .trim()
    .min(3, 'El usuario debe tener al menos 3 caracteres')
    .max(50, 'El usuario no puede exceder 50 caracteres')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'El usuario solo puede contener letras, números, puntos, guiones y guiones bajos'
    ),
  cargo: z
    .string({ required_error: 'El cargo es obligatorio' })
    .trim()
    .min(2, 'El cargo debe tener al menos 2 caracteres')
    .max(100, 'El cargo no puede exceder 100 caracteres'),
  password: z
    .string()
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres')
    .max(100, 'La contraseña no puede exceder 100 caracteres')
    .optional(),
});

export const updateAdminStatusSchema = z.object({
  activo: z.boolean({ required_error: 'El estado activo es obligatorio' }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterAdminInput = z.infer<typeof registerAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;
export type UpdateAdminStatusInput = z.infer<typeof updateAdminStatusSchema>;

export interface AdminPublicData {
  id: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  usuario: string;
  cargo: string; // Dato informativo; no otorga ni restringe permisos
  activo: boolean;
}

export interface AuthResponse {
  token: string;
  admin: AdminPublicData;
}

const ADMIN_PUBLIC_COLUMNS = `
  id,
  nombre_completo AS "nombreCompleto",
  carnet_identidad AS "carnetIdentidad",
  celular,
  usuario,
  cargo,
  activo
`;

export class AuthService {
  private signToken(admin: { id: number; usuario: string }): string {
    const signOptions: SignOptions = {
      subject: String(admin.id),
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    };

    return jwt.sign({ usuario: admin.usuario }, env.JWT_SECRET, signOptions);
  }

  public async login(input: LoginInput): Promise<AuthResponse> {
    const result = await query<AdminPublicData>(
      `SELECT ${ADMIN_PUBLIC_COLUMNS}
       FROM administrador
       WHERE usuario = $1
         AND activo = TRUE
         AND password_hash = crypt($2, password_hash)`,
      [input.usuario, input.password]
    );

    const admin = result.rows[0];
    if (!admin) {
      throw new HttpError(401, 'Credenciales inválidas o cuenta inactiva');
    }

    const token = this.signToken({ id: admin.id, usuario: admin.usuario });

    return {
      token,
      admin,
    };
  }

  public async registerAdmin(input: RegisterAdminInput): Promise<AdminPublicData> {
    const existingResult = await query<{ usuario: string; carnet_identidad: string }>(
      `SELECT usuario, carnet_identidad
       FROM administrador
       WHERE usuario = $1 OR carnet_identidad = $2
       LIMIT 1`,
      [input.usuario, input.carnetIdentidad]
    );

    const existing = existingResult.rows[0];
    if (existing) {
      if (existing.usuario === input.usuario) {
        throw new HttpError(409, 'El nombre de usuario ya está registrado');
      }
      throw new HttpError(409, 'El carnet de identidad ya está registrado');
    }

    const insertResult = await query<AdminPublicData>(
      `INSERT INTO administrador (
         nombre_completo, carnet_identidad, celular, usuario, password_hash, cargo
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${ADMIN_PUBLIC_COLUMNS}`,
      [
        input.nombreCompleto,
        input.carnetIdentidad,
        input.celular,
        input.usuario,
        input.password,
        input.cargo,
      ]
    );

    return insertResult.rows[0]!;
  }

  public async getAdminById(id: number): Promise<AdminPublicData> {
    const result = await query<AdminPublicData>(
      `SELECT ${ADMIN_PUBLIC_COLUMNS}
       FROM administrador
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    const admin = result.rows[0];
    if (!admin) {
      throw new HttpError(404, 'Administrador no encontrado');
    }

    return admin;
  }

  public async updateAdmin(id: number, input: UpdateAdminInput): Promise<AdminPublicData> {
    const targetResult = await query<{ id: number }>(
      `SELECT id
       FROM administrador
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    if (!targetResult.rows[0]) {
      throw new HttpError(404, 'Administrador no encontrado');
    }

    const duplicateResult = await query<{ usuario: string; carnet_identidad: string }>(
      `SELECT usuario, carnet_identidad
       FROM administrador
       WHERE (usuario = $1 OR carnet_identidad = $2)
         AND id <> $3
       LIMIT 1`,
      [input.usuario, input.carnetIdentidad, id]
    );

    const duplicate = duplicateResult.rows[0];
    if (duplicate) {
      if (duplicate.usuario === input.usuario) {
        throw new HttpError(409, 'El nombre de usuario ya está registrado');
      }
      throw new HttpError(409, 'El carnet de identidad ya está registrado');
    }

    if (input.password) {
      // El trigger trg_hash_password_administrador hashea password_hash al ejecutarse UPDATE
      const updatedWithPassResult = await query<AdminPublicData>(
        `UPDATE administrador
         SET nombre_completo = $1,
             carnet_identidad = $2,
             celular = $3,
             usuario = $4,
             cargo = $5,
             password_hash = $6
         WHERE id = $7
         RETURNING ${ADMIN_PUBLIC_COLUMNS}`,
        [
          input.nombreCompleto,
          input.carnetIdentidad,
          input.celular,
          input.usuario,
          input.cargo,
          input.password,
          id,
        ]
      );

      return updatedWithPassResult.rows[0]!;
    }

    const updatedResult = await query<AdminPublicData>(
      `UPDATE administrador
       SET nombre_completo = $1,
           carnet_identidad = $2,
           celular = $3,
           usuario = $4,
           cargo = $5
       WHERE id = $6
       RETURNING ${ADMIN_PUBLIC_COLUMNS}`,
      [
        input.nombreCompleto,
        input.carnetIdentidad,
        input.celular,
        input.usuario,
        input.cargo,
        id,
      ]
    );

    return updatedResult.rows[0]!;
  }

  public async updateAdminStatus(
    id: number,
    input: UpdateAdminStatusInput,
    currentAdminId: number
  ): Promise<AdminPublicData> {
    if (!input.activo && id === currentAdminId) {
      throw new HttpError(400, 'No puedes desactivar tu propia cuenta mientras tienes sesión activa');
    }

    const updatedResult = await query<AdminPublicData>(
      `UPDATE administrador
       SET activo = $1
       WHERE id = $2
       RETURNING ${ADMIN_PUBLIC_COLUMNS}`,
      [input.activo, id]
    );

    const updated = updatedResult.rows[0];
    if (!updated) {
      throw new HttpError(404, 'Administrador no encontrado');
    }

    return updated;
  }

  public async listAdministradores(): Promise<AdminPublicData[]> {
    const result = await query<AdminPublicData>(
      `SELECT ${ADMIN_PUBLIC_COLUMNS}
       FROM administrador
       ORDER BY id ASC`
    );

    return result.rows;
  }
}

export const authService = new AuthService();