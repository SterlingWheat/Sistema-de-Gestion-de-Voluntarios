import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { voluntarioService } from '../src/services/voluntario.service';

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
  pool: {
    end: vi.fn(),
    connect: vi.fn(),
  },
  query: vi.fn(),
}));

describe('Documentación del perfil de voluntario (/api/voluntarios/:id/documentacion)', () => {
  const mockAdminAuth = {
    id: 1,
    nombreCompleto: 'Admin Casa Amandita',
    carnetIdentidad: '1234567 LP',
    celular: '70011223',
    usuario: 'admin',
    cargo: 'Coordinador General',
  };

  const validToken = jwt.sign({ usuario: 'admin' }, TEST_JWT_SECRET, {
    subject: '1',
    expiresIn: '1h',
  });

  const baseDetalle = {
    id: 4,
    nombreCompleto: 'Lucía Fernanda Mamani Choque',
    carnetIdentidad: '7845120 LP',
    celular: '71543210',
    institucion: 'Universidad Católica Boliviana',
    carrera: 'Ingeniería de Sistemas',
    tipoVinculacion: 'Voluntario' as const,
    entregoCertificadoNacimiento: true,
    firmoCodigoConducta: true,
    periodoId: 2,
    fechaIngreso: '2026-03-10',
    fechaConclusion: null,
    estadoPeriodo: 'Activo' as const,
    periodos: [
      {
        id: 2,
        voluntarioId: 4,
        fechaIngreso: '2026-03-10',
        fechaConclusion: null,
        estado: 'Activo' as const,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('responde 401 si se intenta actualizar la documentación sin token JWT', async () => {
    const res = await request(app)
      .patch('/api/voluntarios/4/documentacion')
      .send({
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
      });

    expect(res.status).toBe(401);
  });

  it('actualiza el cumplimiento documental (200) y retorna el perfil actualizado', async () => {
    vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
    const updateSpy = vi
      .spyOn(voluntarioService, 'updateDocumentacion')
      .mockResolvedValueOnce(baseDetalle);

    const res = await request(app)
      .patch('/api/voluntarios/4/documentacion')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
      });

    expect(res.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledWith(4, {
      entregoCertificadoNacimiento: true,
      firmoCodigoConducta: true,
    });
    expect(res.body.voluntario).toEqual(baseDetalle);
    expect(res.body.voluntario.entregoCertificadoNacimiento).toBe(true);
    expect(res.body.voluntario.firmoCodigoConducta).toBe(true);
  });

  it('responde 400 si los campos documentales no son booleanos válidos', async () => {
    vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

    const res = await request(app)
      .patch('/api/voluntarios/4/documentacion')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        entregoCertificadoNacimiento: 'Entregado',
        firmoCodigoConducta: true,
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Datos de entrada inválidos');
  });

  it('responde 404 cuando el voluntario no existe al actualizar su documentación', async () => {
    vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
    vi.spyOn(voluntarioService, 'updateDocumentacion').mockRejectedValueOnce(
      new HttpError(404, 'Voluntario no encontrado')
    );

    const res = await request(app)
      .patch('/api/voluntarios/999/documentacion')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        entregoCertificadoNacimiento: false,
        firmoCodigoConducta: true,
      });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Voluntario no encontrado');
  });
});