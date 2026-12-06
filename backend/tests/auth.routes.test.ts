import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';

const TEST_JWT_SECRET = 'clave_secreta_de_prueba_muy_larga_y_segura_123456';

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

describe('Rutas de Autenticación (/api/auth)', () => {
  const mockAdminPublic = {
    id: 1,
    nombreCompleto: 'Admin Casa Amandita',
    carnetIdentidad: '1234567 LP',
    celular: '70011223',
    usuario: 'admin',
    cargo: 'Coordinador General',
    activo: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/auth/login', () => {
    it('responde 200 con token y datos del administrador cuando las credenciales son válidas', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminPublic] } as any);

      const res = await request(app).post('/api/auth/login').send({
        usuario: 'admin',
        password: 'AdminPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.admin).toEqual(mockAdminPublic);
      expect(res.body.admin.passwordHash).toBeUndefined();
    });

    it('responde 400 cuando faltan campos obligatorios', async () => {
      const res = await request(app).post('/api/auth/login').send({
        usuario: '',
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('responde 401 cuando la contraseña, el usuario o el estado activo son inválidos', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      const res = await request(app).post('/api/auth/login').send({
        usuario: 'admin',
        password: 'ClaveEquivocada!',
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Credenciales inválidas o cuenta inactiva');
    });
  });

  describe('Protección de rutas y gestión de administradores', () => {
    it('responde 401 en GET /api/auth/me si no se envía token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('responde 401 en POST /api/auth/register si no hay sesión autenticada', async () => {
      const res = await request(app).post('/api/auth/register').send({
        nombreCompleto: 'Nuevo Admin',
        carnetIdentidad: '8888888 LP',
        celular: '78888888',
        usuario: 'nuevoadmin',
        password: 'PasswordSeguro123!',
        cargo: 'Auxiliar Administrativo',
      });

      expect(res.status).toBe(401);
    });

    it('permite registrar un nuevo administrador (201) con un token JWT válido', async () => {
      const validToken = jwt.sign({ usuario: 'admin' }, TEST_JWT_SECRET, {
        subject: '1',
        expiresIn: '1h',
      });

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminPublic] } as any)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: 'Lucía Flores Choque',
              carnetIdentidad: '5544332 LP',
              celular: '75544332',
              usuario: 'lflores',
              cargo: 'Encargada de Cocina',
              activo: true,
            },
          ],
        } as any);

      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          nombreCompleto: 'Lucía Flores Choque',
          carnetIdentidad: '5544332 LP',
          celular: '75544332',
          usuario: 'lflores',
          password: 'PasswordSeguro123!',
          cargo: 'Encargada de Cocina',
        });

      expect(res.status).toBe(201);
      expect(res.body.admin).toEqual({
        id: 2,
        nombreCompleto: 'Lucía Flores Choque',
        carnetIdentidad: '5544332 LP',
        celular: '75544332',
        usuario: 'lflores',
        cargo: 'Encargada de Cocina',
        activo: true,
      });
    });

    it('permite editar un administrador (200), cambiar contraseña y alternar su estado activo/inactivo (200)', async () => {
      const validToken = jwt.sign({ usuario: 'admin' }, TEST_JWT_SECRET, {
        subject: '1',
        expiresIn: '1h',
      });

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminPublic] } as any)
        .mockResolvedValueOnce({ rows: [{ id: 2 }] } as any)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: 'Lucía Flores Editada',
              carnetIdentidad: '5544332 LP',
              celular: '75544332',
              usuario: 'lflores',
              cargo: 'Coordinadora de Comedor',
              activo: true,
            },
          ],
        } as any);

      const editRes = await request(app)
        .put('/api/auth/administradores/2')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          nombreCompleto: 'Lucía Flores Editada',
          carnetIdentidad: '5544332 LP',
          celular: '75544332',
          usuario: 'lflores',
          cargo: 'Coordinadora de Comedor',
          password: 'NuevaPasswordSegura2026!',
        });

      expect(editRes.status).toBe(200);
      expect(editRes.body.admin.cargo).toBe('Coordinadora de Comedor');

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminPublic] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              nombreCompleto: 'Lucía Flores Editada',
              carnetIdentidad: '5544332 LP',
              celular: '75544332',
              usuario: 'lflores',
              cargo: 'Coordinadora de Comedor',
              activo: false,
            },
          ],
        } as any);

      const statusRes = await request(app)
        .patch('/api/auth/administradores/2/estado')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ activo: false });

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.admin.activo).toBe(false);
    });

    it('responde 400 en PUT /api/auth/administradores/2 si la nueva contraseña tiene menos de 8 caracteres', async () => {
      const validToken = jwt.sign({ usuario: 'admin' }, TEST_JWT_SECRET, {
        subject: '1',
        expiresIn: '1h',
      });

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminPublic] } as any);

      const res = await request(app)
        .put('/api/auth/administradores/2')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          nombreCompleto: 'Lucía Flores Editada',
          carnetIdentidad: '5544332 LP',
          celular: '75544332',
          usuario: 'lflores',
          cargo: 'Coordinadora de Comedor',
          password: '123',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('responde 200 en POST /api/auth/logout con token válido', async () => {
      const validToken = jwt.sign({ usuario: 'admin' }, TEST_JWT_SECRET, {
        subject: '1',
        expiresIn: '1h',
      });

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminPublic] } as any);

      const res = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Sesión cerrada correctamente');
    });
  });
});