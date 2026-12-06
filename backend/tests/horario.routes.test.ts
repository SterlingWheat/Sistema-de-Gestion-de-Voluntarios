import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { horarioService } from '../src/services/horario.service';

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

describe('Rutas de Horarios (/api/horarios)', () => {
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

  const mockHorarioIndividual = {
    activos: [
      { diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' },
      { diaSemana: 3 as const, horaInicio: '08:00', horaFin: '12:00' },
      { diaSemana: 5 as const, horaInicio: '08:00', horaFin: '12:00' },
    ],
    historial: [
      {
        diaSemana: 1 as const,
        horaInicio: '14:00',
        horaFin: '18:00',
        fechaDesde: '2026-10-01',
        fechaHasta: '2026-11-15',
        numeroVersion: 1,
        esVigente: false,
        periodoId: 2,
        fechaIngresoPeriodo: '2026-09-01',
        fechaConclusionPeriodo: null,
        estadoPeriodo: 'Activo',
      },
    ],
    historialPorPeriodo: [
      {
        periodoId: 2,
        fechaIngreso: '2026-09-01',
        fechaConclusion: null,
        estado: 'Activo',
        cambios: [
          {
            diaSemana: 1 as const,
            horaInicio: '14:00',
            horaFin: '18:00',
            fechaDesde: '2026-10-01',
            fechaHasta: '2026-11-15',
            numeroVersion: 1,
            esVigente: false,
            periodoId: 2,
            fechaIngresoPeriodo: '2026-09-01',
            fechaConclusionPeriodo: null,
            estadoPeriodo: 'Activo',
          },
        ],
        versionesHorario: [
          {
            version: 1,
            etiqueta: 'Horario 1',
            fechaDesde: '2026-10-01',
            fechaHasta: '2026-11-15',
            esVigente: false,
            dias: [{ diaSemana: 1 as const, horaInicio: '14:00', horaFin: '18:00' }],
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Protección de rutas', () => {
    it('responde 401 en GET /api/horarios/general sin token JWT', async () => {
      const res = await request(app).get('/api/horarios/general');
      expect(res.status).toBe(401);
    });

    it('responde 401 en GET /api/horarios/:id sin token JWT', async () => {
      const res = await request(app).get('/api/horarios/1');
      expect(res.status).toBe(401);
    });

    it('responde 401 en PUT /api/horarios/:id sin token JWT', async () => {
      const res = await request(app).put('/api/horarios/1').send({
        dias: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
      });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/horarios/general', () => {
    it('retorna la vista general de horarios activos de voluntarios (200)', async () => {
      const mockGeneral = [
        {
          voluntarioId: 1,
          nombreCompleto: 'Juan Pérez',
          dias: [
            { diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' },
            { diaSemana: 3 as const, horaInicio: '08:00', horaFin: '12:00' },
          ],
        },
        {
          voluntarioId: 2,
          nombreCompleto: 'María López',
          dias: [
            { diaSemana: 2 as const, horaInicio: '14:00', horaFin: '18:00' },
            { diaSemana: 6 as const, horaInicio: '08:00', horaFin: '12:00' },
          ],
        },
      ];

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const generalSpy = vi
        .spyOn(horarioService, 'getHorariosActivosGeneral')
        .mockResolvedValueOnce(mockGeneral);

      const res = await request(app)
        .get('/api/horarios/general')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(generalSpy).toHaveBeenCalledTimes(1);
      expect(res.body).toEqual({ horarios: mockGeneral });
    });
  });

  describe('GET /api/horarios/:id', () => {
    it('responde 400 si el parámetro :id no es un entero positivo', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .get('/api/horarios/abc')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Identificador de voluntario inválido');
    });

    it('retorna horarios activos e historial por periodo de un voluntario (200)', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const getSpy = vi
        .spyOn(horarioService, 'getHorarioVoluntario')
        .mockResolvedValueOnce(mockHorarioIndividual);

      const res = await request(app)
        .get('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(getSpy).toHaveBeenCalledWith(1);
      expect(res.body).toEqual({ horario: mockHorarioIndividual });
    });

    it('responde 404 si el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      vi.spyOn(horarioService, 'getHorarioVoluntario').mockRejectedValueOnce(
        new HttpError(404, 'Voluntario no encontrado')
      );

      const res = await request(app)
        .get('/api/horarios/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toBe('Voluntario no encontrado');
    });
  });

  describe('PUT /api/horarios/:id', () => {
    it('actualiza el horario de lunes a sábado y retorna 200', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const updateSpy = vi
        .spyOn(horarioService, 'updateHorarioVoluntario')
        .mockResolvedValueOnce(mockHorarioIndividual);

      const payload = {
        dias: [
          { diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' },
          { diaSemana: 3, horaInicio: '08:00', horaFin: '12:00' },
          { diaSemana: 5, horaInicio: '08:00', horaFin: '12:00' },
        ],
      };

      const res = await request(app)
        .put('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Horario actualizado correctamente');
      expect(updateSpy).toHaveBeenCalledWith(1, payload);
      expect(res.body.horario).toEqual(mockHorarioIndividual);
    });

    it('responde 400 si el voluntario está en estado Inactivo o Finalizado', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      vi.spyOn(horarioService, 'updateHorarioVoluntario').mockRejectedValueOnce(
        new HttpError(
          400,
          'No se puede modificar el horario de un voluntario en estado Inactivo. El registro se encuentra en modo de solo lectura'
        )
      );

      const res = await request(app)
        .put('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          dias: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('solo lectura');
    });

    it('responde 400 si no se envía ningún día en dias', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .put('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ dias: [] });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('responde 400 si horaInicio es mayor o igual a horaFin', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .put('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          dias: [{ diaSemana: 2, horaInicio: '16:00', horaFin: '14:00' }],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('responde 400 si el día de la semana está fuera del rango 1..6', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .put('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          dias: [{ diaSemana: 7, horaInicio: '08:00', horaFin: '12:00' }],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('responde 400 si hay días duplicados en la petición', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .put('/api/horarios/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          dias: [
            { diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' },
            { diaSemana: 1, horaInicio: '14:00', horaFin: '18:00' },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });
  });
});