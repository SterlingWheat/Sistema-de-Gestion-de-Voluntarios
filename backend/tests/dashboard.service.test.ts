import { beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '../src/config/db';
import { DashboardService } from '../src/services/dashboard.service';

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

describe('DashboardService', () => {
  let service: DashboardService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DashboardService();
  });

  it('consolida los indicadores de voluntarios, asistencias, próximas jornadas y documentación pendiente', async () => {
    vi.mocked(query)
      .mockResolvedValueOnce({
        rows: [
          {
            totalRegistrados: '10',
            activos: '6',
            inactivos: '2',
            finalizados: '2',
            sinPeriodo: '0',
          },
        ],
      } as any)
      .mockResolvedValueOnce({
        rows: [
          {
            totalAsistencias: '4',
            totalAusencias: '1',
          },
        ],
      } as any)
      .mockResolvedValueOnce({
        rows: [
          {
            voluntarioId: 1,
            nombreCompleto: 'Luis Ruben Zelaya Rivera',
            carnetIdentidad: '8194116',
            tipoVinculacion: 'Voluntario',
            diaSemana: 2,
            fechaProgramada: '2026-12-08',
            esHoy: true,
            horaInicio: '08:00',
            horaFin: '12:00',
            horas: '4.0',
          },
          {
            voluntarioId: 2,
            nombreCompleto: 'Ricardo Tomas Camacho Montalvo',
            carnetIdentidad: '1511616',
            tipoVinculacion: 'Pasante',
            diaSemana: 3,
            fechaProgramada: '2026-12-09',
            esHoy: false,
            horaInicio: '08:00',
            horaFin: '12:00',
            horas: '4.0',
          },
        ],
      } as any)
      .mockResolvedValueOnce({
        rows: [
          {
            voluntarioId: 3,
            nombreCompleto: 'Ana María Mamani',
            carnetIdentidad: '3333333 LP',
            tipoVinculacion: 'Voluntario',
            estadoPeriodo: 'Activo',
            entregoCertificadoNacimiento: false,
            firmoCodigoConducta: false,
          },
          {
            voluntarioId: 4,
            nombreCompleto: 'Carlos Quispe',
            carnetIdentidad: '4444444 LP',
            tipoVinculacion: 'Pasante',
            estadoPeriodo: 'Inactivo',
            entregoCertificadoNacimiento: true,
            firmoCodigoConducta: false,
          },
        ],
      } as any);

    const kpis = await service.getDashboardKpis('2026-12-08');

    expect(kpis.fechaReferencia).toBe('2026-12-08');
    expect(kpis.resumenVoluntarios).toEqual({
      totalRegistrados: 10,
      activos: 6,
      inactivos: 2,
      finalizados: 2,
      sinPeriodo: 0,
    });
    expect(kpis.asistenciaDia).toEqual({
      fecha: '2026-12-08',
      totalAsistencias: 4,
      totalAusencias: 1,
      totalRegistradosDia: 5,
    });
    expect(kpis.proximasJornadas.total).toBe(2);
    expect(kpis.proximasJornadas.jornadas[0]).toMatchObject({
      voluntarioId: 1,
      diaNombre: 'Martes',
      esHoy: true,
      horas: 4,
    });
    expect(kpis.proximasJornadas.jornadas[1]).toMatchObject({
      voluntarioId: 2,
      diaNombre: 'Miércoles',
      esHoy: false,
    });
    expect(kpis.documentacionPendiente).toEqual({
      totalVoluntariosPendientes: 2,
      sinCopiaCarnet: 1,
      sinCodigoConducta: 2,
      voluntarios: [
        {
          voluntarioId: 3,
          nombreCompleto: 'Ana María Mamani',
          carnetIdentidad: '3333333 LP',
          tipoVinculacion: 'Voluntario',
          estadoPeriodo: 'Activo',
          entregoCertificadoNacimiento: false,
          firmoCodigoConducta: false,
          pendientes: ['Copia de carnet de identidad', 'Código de conducta'],
        },
        {
          voluntarioId: 4,
          nombreCompleto: 'Carlos Quispe',
          carnetIdentidad: '4444444 LP',
          tipoVinculacion: 'Pasante',
          estadoPeriodo: 'Inactivo',
          entregoCertificadoNacimiento: true,
          firmoCodigoConducta: false,
          pendientes: ['Código de conducta'],
        },
      ],
    });
  });

  it('retorna ceros y listas vacías cuando no hay registros en base de datos', async () => {
    vi.mocked(query)
      .mockResolvedValueOnce({ rows: [] } as any)
      .mockResolvedValueOnce({ rows: [] } as any)
      .mockResolvedValueOnce({ rows: [] } as any)
      .mockResolvedValueOnce({ rows: [] } as any);

    const kpis = await service.getDashboardKpis('2026-12-08');

    expect(kpis.resumenVoluntarios).toEqual({
      totalRegistrados: 0,
      activos: 0,
      inactivos: 0,
      finalizados: 0,
      sinPeriodo: 0,
    });
    expect(kpis.asistenciaDia).toEqual({
      fecha: '2026-12-08',
      totalAsistencias: 0,
      totalAusencias: 0,
      totalRegistradosDia: 0,
    });
    expect(kpis.proximasJornadas).toEqual({
      total: 0,
      jornadas: [],
    });
    expect(kpis.documentacionPendiente).toEqual({
      totalVoluntariosPendientes: 0,
      sinCopiaCarnet: 0,
      sinCodigoConducta: 0,
      voluntarios: [],
    });
  });
});