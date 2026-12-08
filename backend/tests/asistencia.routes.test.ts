import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { asistenciaService } from '../src/services/asistencia.service';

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

describe('Rutas de Asistencias (/api/asistencias)', () => {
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

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Protección de rutas', () => {
    it('responde 401 en GET /api/asistencias/diaria sin token JWT', async () => {
      const res = await request(app).get('/api/asistencias/diaria?fecha=2026-12-05');
      expect(res.status).toBe(401);
    });

    it('responde 401 en POST /api/asistencias sin token JWT', async () => {
      const res = await request(app).post('/api/asistencias').send({
        voluntarioId: 1,
        fecha: '2026-12-05',
        asistio: true,
      });
      expect(res.status).toBe(401);
    });

    it('responde 401 en PUT /api/asistencias/:id sin token JWT', async () => {
      const res = await request(app).put('/api/asistencias/1').send({ asistio: false });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/asistencias/diaria', () => {
    it('retorna la asistencia diaria de la fecha indicada (200)', async () => {
      const mockDiaria = {
        fecha: '2026-12-05',
        diaSemana: 6,
        esDomingo: false,
        habilitados: [
          {
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            carnetIdentidad: '1111111 LP',
            tipoVinculacion: 'Voluntario' as const,
            periodoId: 1,
            fechaIngreso: '2026-01-01',
            fechaConclusion: null,
            diaSemana: 6,
            horaInicio: '08:00',
            horaFin: '12:00',
            asistenciaId: 10,
            asistio: true,
            estadoAsistencia: 'Presente' as const,
          },
        ],
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi.spyOn(asistenciaService, 'getAsistenciaDiaria').mockResolvedValueOnce(mockDiaria);

      const res = await request(app)
        .get('/api/asistencias/diaria')
        .query({ fecha: '2026-12-05' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith('2026-12-05');
      expect(res.body).toEqual(mockDiaria);
    });

    it('responde 400 si la fecha tiene formato inválido', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .get('/api/asistencias/diaria')
        .query({ fecha: '05-12-2026' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/asistencias y GET /api/asistencias/voluntario/:voluntarioId', () => {
    it('filtra asistencias por fecha y voluntarioId en GET /api/asistencias (200)', async () => {
      const mockRows = [
        {
          id: 10,
          voluntarioId: 1,
          nombreCompleto: 'Juan Pérez',
          carnetIdentidad: '1111111 LP',
          tipoVinculacion: 'Voluntario' as const,
          fecha: '2026-12-05',
          asistio: true,
          estadoAsistencia: 'Presente' as const,
          diaSemana: 6,
          horaInicio: '08:00',
          horaFin: '12:00',
        },
      ];

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi.spyOn(asistenciaService, 'listAsistencias').mockResolvedValueOnce(mockRows);

      const res = await request(app)
        .get('/api/asistencias')
        .query({ fecha: '2026-12-05', voluntarioId: '1' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith({ fecha: '2026-12-05', voluntarioId: 1 });
      expect(res.body).toEqual({ asistencias: mockRows });
    });

    it('retorna el historial de asistencia por voluntario (200)', async () => {
      const mockHistorial = {
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        totalRegistros: 1,
        totalPresentes: 1,
        totalAusentes: 0,
        registros: [
          {
            id: 10,
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            carnetIdentidad: '1111111 LP',
            tipoVinculacion: 'Voluntario' as const,
            fecha: '2026-12-05',
            asistio: true,
            estadoAsistencia: 'Presente' as const,
            diaSemana: 6,
            horaInicio: '08:00',
            horaFin: '12:00',
          },
        ],
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(asistenciaService, 'getHistorialVoluntario')
        .mockResolvedValueOnce(mockHistorial);

      const res = await request(app)
        .get('/api/asistencias/voluntario/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(1, undefined);
      expect(res.body).toEqual(mockHistorial);
    });
  });

  describe('POST /api/asistencias y PUT /api/asistencias/:id', () => {
    it('registra asistencia individual (201)', async () => {
      const mockRegistro = {
        id: 15,
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        tipoVinculacion: 'Voluntario' as const,
        fecha: '2026-12-05',
        asistio: true,
        estadoAsistencia: 'Presente' as const,
        diaSemana: 6,
        horaInicio: '08:00',
        horaFin: '12:00',
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(asistenciaService, 'registrarAsistencia')
        .mockResolvedValueOnce(mockRegistro);

      const res = await request(app)
        .post('/api/asistencias')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ voluntarioId: 1, fecha: '2026-12-05', asistio: true });

      expect(res.status).toBe(201);
      expect(spy).toHaveBeenCalledWith({
        voluntarioId: 1,
        fecha: '2026-12-05',
        asistio: true,
      });
      expect(res.body.asistencia).toEqual(mockRegistro);
    });

    it('propaga 409 cuando ya existe asistencia en esa fecha', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      vi.spyOn(asistenciaService, 'registrarAsistencia').mockRejectedValueOnce(
        new HttpError(
          409,
          'Ya existe un registro de asistencia para este voluntario en la fecha seleccionada'
        )
      );

      const res = await request(app)
        .post('/api/asistencias')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ voluntarioId: 1, fecha: '2026-12-05', asistio: true });

      expect(res.status).toBe(409);
    });

    it('actualiza un registro de asistencia existente (200)', async () => {
      const mockActualizado = {
        id: 15,
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        tipoVinculacion: 'Voluntario' as const,
        fecha: '2026-12-05',
        asistio: false,
        estadoAsistencia: 'Ausente' as const,
        diaSemana: 6,
        horaInicio: '08:00',
        horaFin: '12:00',
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi
        .spyOn(asistenciaService, 'actualizarAsistencia')
        .mockResolvedValueOnce(mockActualizado);

      const res = await request(app)
        .put('/api/asistencias/15')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ asistio: false });

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(15, { asistio: false });
      expect(res.body.asistencia.estadoAsistencia).toBe('Ausente');
    });
  });
});