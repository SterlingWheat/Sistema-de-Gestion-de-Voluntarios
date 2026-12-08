import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { observacionService } from '../src/services/observacion.service';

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
  pool: { end: vi.fn(), connect: vi.fn() },
  query: vi.fn(),
}));

describe('Rutas de Observaciones (/api/observaciones)', () => {
  const mockAdminAuth = {
    id: 2,
    nombreCompleto: 'Ricardo Tomas Camacho Montalvo',
    carnetIdentidad: '11419466',
    celular: '67466464',
    usuario: 'Ricardo',
    cargo: 'Supervisor',
  };

  const validToken = jwt.sign({ usuario: 'Ricardo' }, TEST_JWT_SECRET, {
    subject: '2',
    expiresIn: '1h',
  });

  const mockObservacion = {
    id: 1,
    voluntarioId: 1,
    nombreCompleto: 'Juan Pérez',
    carnetIdentidad: '1111111 LP',
    tipoVinculacion: 'Voluntario' as const,
    administradorId: 2,
    administradorNombre: 'Ricardo Tomas Camacho Montalvo',
    administradorUsuario: 'Ricardo',
    fecha: '2026-12-05',
    descripcion: 'Llegó tarde a su jornada.',
    fechaCreacion: '2026-12-05 09:15:00+00',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Protección de rutas', () => {
    it('responde 401 en GET /api/observaciones sin token JWT', async () => {
      const res = await request(app).get('/api/observaciones');
      expect(res.status).toBe(401);
    });

    it('responde 401 en GET /api/observaciones/voluntario/:voluntarioId sin token JWT', async () => {
      const res = await request(app).get('/api/observaciones/voluntario/1');
      expect(res.status).toBe(401);
    });

    it('responde 401 en POST /api/observaciones sin token JWT', async () => {
      const res = await request(app).post('/api/observaciones').send({
        voluntarioId: 1,
        fecha: '2026-12-05',
        descripcion: 'Llegó tarde a su jornada.',
      });
      expect(res.status).toBe(401);
    });

    it('responde 401 en PUT /api/observaciones/:id sin token JWT', async () => {
      const res = await request(app).put('/api/observaciones/1').send({
        descripcion: 'Observación editada',
      });
      expect(res.status).toBe(401);
    });

    it('responde 401 en DELETE /api/observaciones/:id sin token JWT', async () => {
      const res = await request(app).delete('/api/observaciones/1');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/observaciones y GET /api/observaciones/voluntario/:voluntarioId', () => {
    it('lista observaciones filtradas por voluntarioId (200)', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(observacionService, 'listObservaciones')
        .mockResolvedValueOnce([mockObservacion]);

      const res = await request(app)
        .get('/api/observaciones')
        .query({ voluntarioId: '1' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith({ voluntarioId: 1 });
      expect(res.body).toEqual({ observaciones: [mockObservacion] });
    });

    it('retorna el historial de observaciones de un voluntario (200)', async () => {
      const mockHistorial = {
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        totalObservaciones: 1,
        observaciones: [mockObservacion],
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(observacionService, 'getHistorialVoluntario')
        .mockResolvedValueOnce(mockHistorial);

      const res = await request(app)
        .get('/api/observaciones/voluntario/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(1);
      expect(res.body).toEqual(mockHistorial);
    });

    it('responde 400 si voluntarioId no es un entero positivo', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .get('/api/observaciones/voluntario/abc')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Identificador de voluntario inválido');
    });
  });

  describe('POST /api/observaciones', () => {
    it('registra una observación individual con el administrador autenticado (201)', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(observacionService, 'crearObservacion')
        .mockResolvedValueOnce(mockObservacion);

      const res = await request(app)
        .post('/api/observaciones')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          voluntarioId: 1,
          fecha: '2026-12-05',
          descripcion: 'Llegó tarde a su jornada.',
        });

      expect(res.status).toBe(201);
      expect(spy).toHaveBeenCalledWith(
        {
          voluntarioId: 1,
          fecha: '2026-12-05',
          descripcion: 'Llegó tarde a su jornada.',
        },
        2
      );
      expect(res.body.observacion).toEqual(mockObservacion);
    });

    it('responde 400 si la descripción está vacía', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .post('/api/observaciones')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          voluntarioId: 1,
          fecha: '2026-12-05',
          descripcion: '   ',
        });

      expect(res.status).toBe(400);
    });

    it('propaga 404 si el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      vi.spyOn(observacionService, 'crearObservacion').mockRejectedValueOnce(
        new HttpError(404, 'Voluntario no encontrado')
      );

      const res = await request(app)
        .post('/api/observaciones')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          voluntarioId: 999,
          fecha: '2026-12-05',
          descripcion: 'Llegó tarde a su jornada.',
        });

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/observaciones/:id y DELETE /api/observaciones/:id', () => {
    it('actualiza una observación existente (200)', async () => {
      const updatedObs = {
        ...mockObservacion,
        descripcion: 'Llegó 10 minutos tarde a su jornada.',
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(observacionService, 'actualizarObservacion')
        .mockResolvedValueOnce(updatedObs);

      const res = await request(app)
        .put('/api/observaciones/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          fecha: '2026-12-05',
          descripcion: 'Llegó 10 minutos tarde a su jornada.',
        });

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(1, {
        fecha: '2026-12-05',
        descripcion: 'Llegó 10 minutos tarde a su jornada.',
      });
      expect(res.body.observacion.descripcion).toBe('Llegó 10 minutos tarde a su jornada.');
    });

    it('elimina una observación existente (200)', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(observacionService, 'eliminarObservacion')
        .mockResolvedValueOnce(mockObservacion);

      const res = await request(app)
        .delete('/api/observaciones/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(1);
      expect(res.body.observacion).toEqual(mockObservacion);
    });

    it('responde 404 al intentar eliminar una observación inexistente', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      vi.spyOn(observacionService, 'eliminarObservacion').mockRejectedValueOnce(
        new HttpError(404, 'Observación no encontrada')
      );

      const res = await request(app)
        .delete('/api/observaciones/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
    });
  });
});