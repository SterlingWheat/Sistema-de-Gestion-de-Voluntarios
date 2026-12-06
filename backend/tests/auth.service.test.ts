import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { AuthService } from '../src/services/auth.service';

vi.mock('../src/config/env', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 3000,
    CORS_ORIGIN: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/test?sslmode=require',
    JWT_SECRET: 'clave_secreta_de_prueba_muy_larga_y_segura_123456',
    JWT_EXPIRES_IN: '8h',
  },
}));

vi.mock('../src/config/db', () => ({
  pool: { end: vi.fn() },
  query: vi.fn(),
}));

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    authService = new AuthService();
  });

  describe('login', () => {
    it('retorna token JWT válido y datos del administrador cuando las credenciales son válidas y la cuenta está activa', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            nombreCompleto: 'Ana María Mamani',
            carnetIdentidad: '4892014 LP',
            celular: '71234567',
            usuario: 'amamani',
            cargo: 'Coordinadora de Voluntariado',
            activo: true,
          },
        ],
      } as any);

      const result = await authService.login({
        usuario: 'amamani',
        password: 'PasswordSegura123!',
      });

      expect(result.token).toEqual(expect.any(String));
      expect(result.admin).toEqual({
        id: 1,
        nombreCompleto: 'Ana María Mamani',
        carnetIdentidad: '4892014 LP',
        celular: '71234567',
        usuario: 'amamani',
        cargo: 'Coordinadora de Voluntariado',
        activo: true,
      });

      const decoded = jwt.verify(
        result.token,
        'clave_secreta_de_prueba_muy_larga_y_segura_123456'
      ) as jwt.JwtPayload;
      expect(decoded.sub).toBe('1');
      expect(decoded.usuario).toBe('amamani');
    });

    it('lanza HttpError 401 si el usuario no existe, está inactivo o la contraseña no coincide', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(
        authService.login({
          usuario: 'no_existe',
          password: 'CualquierPassword123',
        })
      ).rejects.toMatchObject({
        statusCode: 401,
        message: 'Credenciales inválidas o cuenta inactiva',
      });
    });
  });

  describe('registerAdmin', () => {
    const validInput = {
      nombreCompleto: 'Carlos Quispe Condori',
      carnetIdentidad: '6754321 LP',
      celular: '76543210',
      usuario: 'cquispe',
      password: 'PasswordAdmin2026!',
      cargo: 'Encargado de Turnos',
    };

    it('inserta el administrador pasando la contraseña para que la hashee el trigger de PostgreSQL', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: validInput.nombreCompleto,
              carnetIdentidad: validInput.carnetIdentidad,
              celular: validInput.celular,
              usuario: validInput.usuario,
              cargo: validInput.cargo,
              activo: true,
            },
          ],
        } as any);

      const created = await authService.registerAdmin(validInput);

      expect(query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('INSERT INTO administrador'),
        [
          validInput.nombreCompleto,
          validInput.carnetIdentidad,
          validInput.celular,
          validInput.usuario,
          validInput.password,
          validInput.cargo,
        ]
      );
      expect(created.id).toBe(2);
      expect(created.activo).toBe(true);
      expect(created).not.toHaveProperty('passwordHash');
    });

    it('lanza HttpError 409 si el usuario ya existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [{ usuario: 'cquispe', carnet_identidad: '9999999 LP' }],
      } as any);

      await expect(authService.registerAdmin(validInput)).rejects.toBeInstanceOf(HttpError);
    });

    it('lanza HttpError 409 si el carnet de identidad ya existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [{ usuario: 'otro', carnet_identidad: '6754321 LP' }],
      } as any);

      await expect(authService.registerAdmin(validInput)).rejects.toMatchObject({
        statusCode: 409,
        message: 'El carnet de identidad ya está registrado',
      });
    });
  });

  describe('updateAdmin y updateAdminStatus', () => {
    it('actualiza los datos de un administrador existente sin modificar contraseña cuando no se envía password', async () => {
      const updatePayload = {
        nombreCompleto: 'Carlos Quispe Actualizado',
        carnetIdentidad: '6754321 LP',
        celular: '70099887',
        usuario: 'cquispe',
        cargo: 'Supervisor de Comedor',
      };

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [{ id: 2 }] } as any)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              ...updatePayload,
              activo: true,
            },
          ],
        } as any);

      const updated = await authService.updateAdmin(2, updatePayload);

      expect(query).toHaveBeenNthCalledWith(
        3,
        expect.not.stringContaining('password_hash'),
        [
          updatePayload.nombreCompleto,
          updatePayload.carnetIdentidad,
          updatePayload.celular,
          updatePayload.usuario,
          updatePayload.cargo,
          2,
        ]
      );
      expect(updated.cargo).toBe('Supervisor de Comedor');
      expect(updated.celular).toBe('70099887');
    });

    it('actualiza password_hash cuando se envía una nueva contraseña en updateAdmin', async () => {
      const updatePayload = {
        nombreCompleto: 'Carlos Quispe Actualizado',
        carnetIdentidad: '6754321 LP',
        celular: '70099887',
        usuario: 'cquispe',
        cargo: 'Supervisor de Comedor',
        password: 'NuevaPassword2026!',
      };

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [{ id: 2 }] } as any)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: updatePayload.nombreCompleto,
              carnetIdentidad: updatePayload.carnetIdentidad,
              celular: updatePayload.celular,
              usuario: updatePayload.usuario,
              cargo: updatePayload.cargo,
              activo: true,
            },
          ],
        } as any);

      const updated = await authService.updateAdmin(2, updatePayload);

      expect(query).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining('password_hash = $6'),
        [
          updatePayload.nombreCompleto,
          updatePayload.carnetIdentidad,
          updatePayload.celular,
          updatePayload.usuario,
          updatePayload.cargo,
          updatePayload.password,
          2,
        ]
      );
      expect(updated.id).toBe(2);
    });

    it('impide que un administrador se desactive a sí mismo', async () => {
      await expect(
        authService.updateAdminStatus(1, { activo: false }, 1)
      ).rejects.toMatchObject({
        statusCode: 400,
        message: 'No puedes desactivar tu propia cuenta mientras tienes sesión activa',
      });
    });

    it('desactiva y reactiva a otro administrador', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: 'Carlos Quispe',
              carnetIdentidad: '6754321 LP',
              celular: '76543210',
              usuario: 'cquispe',
              cargo: 'Encargado de Turnos',
              activo: false,
            },
          ],
        } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: 'Carlos Quispe',
              carnetIdentidad: '6754321 LP',
              celular: '76543210',
              usuario: 'cquispe',
              cargo: 'Encargado de Turnos',
              activo: true,
            },
          ],
        } as any);

      const deactivated = await authService.updateAdminStatus(2, { activo: false }, 1);
      expect(deactivated.activo).toBe(false);

      const reactivated = await authService.updateAdminStatus(2, { activo: true }, 1);
      expect(reactivated.activo).toBe(true);
    });
  });
});