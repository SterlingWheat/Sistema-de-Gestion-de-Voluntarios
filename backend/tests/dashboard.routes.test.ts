import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';
import { dashboardService } from '../src/services/dashboard.service';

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

describe('Rutas de Dashboard (/api/dashboard)', () => {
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

  const mockKpis = {
    fechaReferencia: '2026-12-08',
    resumenVoluntarios: {
      totalRegistrados: 12,
      activos: 8,
      inactivos: 2,
      finalizados: 2,
      sinPeriodo: 0,
    },
    asistenciaDia: {
      fecha: '2026-12-08',
      totalAsistencias: 5,
      totalAusencias: 1,
      totalRegistradosDia: 6,
    },
    proximasJornadas: {
      total: 1,
      jornadas: [
        {
          voluntarioId: 1,
          nombreCompleto: 'Juan Pérez',
          carnetIdentidad: '1111111 LP',
          tipoVinculacion: 'Voluntario' as const,
          diaSemana: 2,
          diaNombre: 'Martes',
          fechaProgramada: '2026-12-08',
          esHoy: true,
          horaInicio: '08:00',
          horaFin: '12:00',
          horas: 4,
        },
      ],
    },
    documentacionPendiente: {
      totalVoluntariosPendientes: 1,
      sinCopiaCarnet: 1,
      sinCodigoConducta: 0,
      voluntarios: [
        {
          voluntarioId: 2,
          nombreCompleto: 'María López',
          carnetIdentidad: '2222222 LP',
          tipoVinculacion: 'Pasante' as const,
          estadoPeriodo: 'Activo' as const,
          entregoCertificadoNacimiento: false,
          firmoCodigoConducta: true,
          pendientes: ['Copia de carnet de identidad'],
        },
      ],
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Protección de rutas', () => {
    it('responde 401 en GET /api/dashboard/kpis sin token JWT', async () => {
      const res = await request(app).get('/api/dashboard/kpis');
      expect(res.status).toBe(401);
    });

    it('responde 401 en GET /api/dashboard/resumen sin token JWT', async () => {
      const res = await request(app).get('/api/dashboard/resumen');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/dashboard/kpis y GET /api/dashboard/resumen', () => {
    it('retorna los indicadores generales del dashboard (200)', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi.spyOn(dashboardService, 'getDashboardKpis').mockResolvedValueOnce(mockKpis);

      const res = await request(app)
        .get('/api/dashboard/kpis')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(undefined);
      expect(res.body).toEqual(mockKpis);
    });

    it('acepta fecha de referencia opcional ?fecha=YYYY-MM-DD (200)', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const spy = vi.spyOn(dashboardService, 'getDashboardKpis').mockResolvedValueOnce(mockKpis);

      const res = await request(app)
        .get('/api/dashboard/resumen')
        .query({ fecha: '2026-12-08' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith('2026-12-08');
      expect(res.body).toEqual(mockKpis);
    });

    it('responde 400 si la fecha tiene un formato inválido', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .get('/api/dashboard/kpis')
        .query({ fecha: '08-12-2026' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });
  });
});