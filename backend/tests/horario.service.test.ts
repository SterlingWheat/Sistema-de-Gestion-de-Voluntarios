import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pool, query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { HorarioService } from '../src/services/horario.service';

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

describe('HorarioService', () => {
  let service: HorarioService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new HorarioService();
  });

  describe('getHorarioVoluntario', () => {
    it('lanza HttpError 404 si el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rowCount: 0, rows: [] } as any);

      await expect(service.getHorarioVoluntario(999)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Voluntario no encontrado',
      });
    });

    it('retorna los horarios activos, el historial incluyendo el vigente sin fechaHasta y las versiones numeradas', async () => {
      const activosRows = [{ diaSemana: 1, horaInicio: '09:00', horaFin: '13:00' }];
      const historialRows = [
        {
          diaSemana: 1,
          horaInicio: '09:00',
          horaFin: '13:00',
          fechaDesde: '2026-12-01',
          fechaHasta: null,
          numeroVersion: 2,
          esVigente: true,
          periodoId: 2,
          fechaIngresoPeriodo: '2026-09-01',
          fechaConclusionPeriodo: null,
          estadoPeriodo: 'Activo',
        },
        {
          diaSemana: 1,
          horaInicio: '14:00',
          horaFin: '18:00',
          fechaDesde: '2026-10-01',
          fechaHasta: '2026-11-30',
          numeroVersion: 1,
          esVigente: false,
          periodoId: 2,
          fechaIngresoPeriodo: '2026-09-01',
          fechaConclusionPeriodo: null,
          estadoPeriodo: 'Activo',
        },
        {
          diaSemana: 3,
          horaInicio: '09:00',
          horaFin: '12:00',
          fechaDesde: '2026-03-01',
          fechaHasta: '2026-07-15',
          numeroVersion: 1,
          esVigente: false,
          periodoId: 1,
          fechaIngresoPeriodo: '2026-02-15',
          fechaConclusionPeriodo: '2026-07-20',
          estadoPeriodo: 'Finalizado',
        },
      ];

      vi.mocked(query)
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] } as any)
        .mockResolvedValueOnce({ rows: activosRows } as any)
        .mockResolvedValueOnce({ rows: historialRows } as any);

      const result = await service.getHorarioVoluntario(1);

      expect(result.activos).toEqual(activosRows);
      expect(result.historial).toEqual(historialRows);
      expect(result.historialPorPeriodo).toHaveLength(2);
      expect(result.historialPorPeriodo?.[0]?.periodoId).toBe(2);
      expect(result.historialPorPeriodo?.[0]?.versionesHorario).toEqual([
        {
          version: 2,
          etiqueta: 'Horario 2',
          fechaDesde: '2026-12-01',
          fechaHasta: null,
          esVigente: true,
          dias: [{ diaSemana: 1, horaInicio: '09:00', horaFin: '13:00' }],
        },
        {
          version: 1,
          etiqueta: 'Horario 1',
          fechaDesde: '2026-10-01',
          fechaHasta: '2026-11-30',
          esVigente: false,
          dias: [{ diaSemana: 1, horaInicio: '14:00', horaFin: '18:00' }],
        },
      ]);
      expect(result.historialPorPeriodo?.[1]?.periodoId).toBe(1);
      expect(result.historialPorPeriodo?.[1]?.fechaConclusion).toBe('2026-07-20');
      expect(result.historialPorPeriodo?.[1]?.versionesHorario[0]?.etiqueta).toBe('Horario 1');
    });
  });

  describe('getHorariosActivosGeneral', () => {
    it('agrupa los días activos por voluntario en la vista general', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            diaSemana: 1,
            horaInicio: '08:00',
            horaFin: '12:00',
          },
          {
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            diaSemana: 3,
            horaInicio: '08:00',
            horaFin: '12:00',
          },
          {
            voluntarioId: 2,
            nombreCompleto: 'María López',
            diaSemana: 2,
            horaInicio: '14:00',
            horaFin: '18:00',
          },
        ],
      } as any);

      const general = await service.getHorariosActivosGeneral();

      expect(general).toEqual([
        {
          voluntarioId: 1,
          nombreCompleto: 'Juan Pérez',
          dias: [
            { diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' },
            { diaSemana: 3, horaInicio: '08:00', horaFin: '12:00' },
          ],
        },
        {
          voluntarioId: 2,
          nombreCompleto: 'María López',
          dias: [{ diaSemana: 2, horaInicio: '14:00', horaFin: '18:00' }],
        },
      ]);
    });
  });

  describe('updateHorarioVoluntario', () => {
    it('cierra vigencia de horarios activos, asocia al periodo vigente, inserta los nuevos en una transacción y retorna el estado actualizado', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // 1. BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // 2. SELECT voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: 5, estado: 'Activo' }],
          }) // 3. SELECT periodo vigente
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
          }) // 4. SELECT activos previos para validar cambios
          .mockResolvedValueOnce({ rows: [{ maxVersion: 1 }] }) // 5. SELECT MAX(numero_version)
          .mockResolvedValueOnce({ rows: [] }) // 6. UPDATE fecha_hasta
          .mockResolvedValueOnce({ rows: [] }) // 7. INSERT día 1
          .mockResolvedValueOnce({ rows: [] }) // 8. INSERT día 4
          .mockResolvedValueOnce({ rows: [] }), // 9. COMMIT
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      vi.mocked(query)
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] } as any)
        .mockResolvedValueOnce({
          rows: [
            { diaSemana: 1, horaInicio: '09:00', horaFin: '13:00' },
            { diaSemana: 4, horaInicio: '14:00', horaFin: '17:00' },
          ],
        } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              diaSemana: 1,
              horaInicio: '09:00',
              horaFin: '13:00',
              fechaDesde: '2026-12-06',
              fechaHasta: null,
              numeroVersion: 2,
              esVigente: true,
              periodoId: 5,
              fechaIngresoPeriodo: '2026-09-15',
              fechaConclusionPeriodo: null,
              estadoPeriodo: 'Activo',
            },
            {
              diaSemana: 1,
              horaInicio: '08:00',
              horaFin: '12:00',
              fechaDesde: '2026-10-01',
              fechaHasta: '2026-12-06',
              numeroVersion: 1,
              esVigente: false,
              periodoId: 5,
              fechaIngresoPeriodo: '2026-09-15',
              fechaConclusionPeriodo: null,
              estadoPeriodo: 'Activo',
            },
          ],
        } as any);

      const updated = await service.updateHorarioVoluntario(1, {
        dias: [
          { diaSemana: 1, horaInicio: '09:00', horaFin: '13:00' },
          { diaSemana: 4, horaInicio: '14:00', horaFin: '17:00' },
        ],
      });

      expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        5,
        expect.stringContaining('MAX(numero_version)'),
        [1]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(
        6,
        expect.stringContaining('UPDATE horario'),
        [1]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(
        7,
        expect.stringContaining('INSERT INTO horario'),
        [1, 5, 1, 4, '09:00', '13:00', 2]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(
        8,
        expect.stringContaining('INSERT INTO horario'),
        [1, 5, 4, 3, '14:00', '17:00', 2]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(9, 'COMMIT');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
      expect(updated.activos).toHaveLength(2);
      expect(updated.historial).toHaveLength(2);
      expect(updated.historialPorPeriodo?.[0]?.periodoId).toBe(5);
    });

    it('rechaza con HttpError 400 y hace ROLLBACK si el periodo del voluntario está Finalizado o Inactivo', async () => {
      const mockClientFinalizado = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // SELECT voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: 5, estado: 'Finalizado' }],
          }) // SELECT periodo finalizado
          .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClientFinalizado as any);

      await expect(
        service.updateHorarioVoluntario(1, {
          dias: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mockClientFinalizado.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClientFinalizado.release).toHaveBeenCalledTimes(1);

      const mockClientInactivo = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // SELECT voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: 5, estado: 'Inactivo' }],
          }) // SELECT periodo inactivo
          .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClientInactivo as any);

      await expect(
        service.updateHorarioVoluntario(1, {
          dias: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mockClientInactivo.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClientInactivo.release).toHaveBeenCalledTimes(1);
    });

    it('rechaza con HttpError 400 y hace ROLLBACK si el horario no presenta cambios respecto al vigente', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // SELECT voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: 5, estado: 'Activo' }],
          }) // SELECT periodo activo
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
          }) // SELECT activos previos idénticos
          .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      await expect(
        service.updateHorarioVoluntario(1, {
          dias: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
        })
      ).rejects.toMatchObject({
        statusCode: 400,
        message: 'No se detectaron cambios respecto al horario vigente actual',
      });

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });

    it('hace ROLLBACK y propaga HttpError 404 si el voluntario no existe', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // voluntario inexistente
          .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      await expect(
        service.updateHorarioVoluntario(999, {
          dias: [{ diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' }],
        })
      ).rejects.toBeInstanceOf(HttpError);

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });
  });
});