import { beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { AsistenciaService } from '../src/services/asistencia.service';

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

describe('AsistenciaService', () => {
  let service: AsistenciaService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AsistenciaService();
  });

  describe('getAsistenciaDiaria', () => {
    it('retorna esDomingo true y lista vacía si la fecha cae domingo (2026-12-06)', async () => {
      const res = await service.getAsistenciaDiaria('2026-12-06');

      expect(res).toEqual({
        fecha: '2026-12-06',
        diaSemana: 7,
        esDomingo: true,
        habilitados: [],
      });
      expect(query).not.toHaveBeenCalled();
    });

    it('retorna voluntarios habilitados para el sábado 2026-12-05 con estado Presente, Ausente o Pendiente', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            carnetIdentidad: '1111111 LP',
            tipoVinculacion: 'Voluntario',
            periodoId: 1,
            fechaIngreso: '2026-01-01',
            fechaConclusion: null,
            diaSemana: 6,
            horaInicio: '08:00',
            horaFin: '12:00',
            asistenciaId: 10,
            asistio: true,
          },
          {
            voluntarioId: 2,
            nombreCompleto: 'María López',
            carnetIdentidad: '2222222 LP',
            tipoVinculacion: 'Pasante',
            periodoId: 2,
            fechaIngreso: '2026-02-01',
            fechaConclusion: null,
            diaSemana: 6,
            horaInicio: '08:00',
            horaFin: '12:00',
            asistenciaId: 11,
            asistio: false,
          },
          {
            voluntarioId: 3,
            nombreCompleto: 'Ana Mamani',
            carnetIdentidad: '3333333 LP',
            tipoVinculacion: 'Voluntario',
            periodoId: 3,
            fechaIngreso: '2026-03-01',
            fechaConclusion: null,
            diaSemana: 6,
            horaInicio: '09:00',
            horaFin: '12:00',
            asistenciaId: null,
            asistio: null,
          },
        ],
      } as any);

      const res = await service.getAsistenciaDiaria('2026-12-05');

      expect(query).toHaveBeenCalledWith(expect.stringContaining('SELECT DISTINCT ON (v.id)'), [
        '2026-12-05',
        6,
      ]);
      expect(res.esDomingo).toBe(false);
      expect(res.diaSemana).toBe(6);
      expect(res.habilitados).toHaveLength(3);
      expect(res.habilitados.find((h) => h.voluntarioId === 1)?.estadoAsistencia).toBe(
        'Presente'
      );
      expect(res.habilitados.find((h) => h.voluntarioId === 2)?.estadoAsistencia).toBe(
        'Ausente'
      );
      expect(res.habilitados.find((h) => h.voluntarioId === 3)?.estadoAsistencia).toBe(
        'Pendiente'
      );
    });
  });

  describe('listAsistencias y getHistorialVoluntario', () => {
    it('construye filtros por fecha y voluntarioId en listAsistencias', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            id: 5,
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            carnetIdentidad: '1111111 LP',
            tipoVinculacion: 'Voluntario',
            fecha: '2026-12-05',
            asistio: true,
            diaSemana: 6,
            horaInicio: '08:00',
            horaFin: '12:00',
          },
        ],
      } as any);

      const list = await service.listAsistencias({ fecha: '2026-12-05', voluntarioId: 1 });

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE a.fecha = $1::date AND a.voluntario_id = $2'),
        ['2026-12-05', 1]
      );
      expect(list).toHaveLength(1);
      expect(list[0]?.estadoAsistencia).toBe('Presente');
    });

    it('lanza HttpError 404 en getHistorialVoluntario si el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(service.getHistorialVoluntario(999)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Voluntario no encontrado',
      });
    });

    it('calcula totales de registros, presentes y ausentes en getHistorialVoluntario', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [{ id: 1, nombreCompleto: 'Juan Pérez', carnetIdentidad: '1111111 LP' }],
        } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 1,
              voluntarioId: 1,
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              fecha: '2026-12-05',
              asistio: true,
              diaSemana: 6,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
            {
              id: 2,
              voluntarioId: 1,
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              fecha: '2026-12-04',
              asistio: false,
              diaSemana: 5,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
          ],
        } as any);

      const historial = await service.getHistorialVoluntario(1);

      expect(historial.totalRegistros).toBe(2);
      expect(historial.totalPresentes).toBe(1);
      expect(historial.totalAusentes).toBe(1);
      expect(historial.registros).toHaveLength(2);
    });
  });

  describe('registrarAsistencia', () => {
    it('registra asistencia individual cuando el voluntario está Activo y tiene horario asignado ese día', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              voluntarioId: 1,
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              estadoPeriodo: 'Activo',
              tieneHorario: true,
              diaSemana: 6,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
          ],
        } as any)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 20,
              voluntarioId: 1,
              fecha: '2026-12-05',
              asistio: true,
            },
          ],
        } as any);

      const created = await service.registrarAsistencia({
        voluntarioId: 1,
        fecha: '2026-12-05',
        asistio: true,
      });

      expect(created).toEqual({
        id: 20,
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        tipoVinculacion: 'Voluntario',
        fecha: '2026-12-05',
        asistio: true,
        estadoAsistencia: 'Presente',
        diaSemana: 6,
        horaInicio: '08:00',
        horaFin: '12:00',
      });
    });

    it('rechaza con HttpError 400 si el voluntario no tiene periodo Activo vigente en la fecha', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            carnetIdentidad: '1111111 LP',
            tipoVinculacion: 'Voluntario',
            estadoPeriodo: null,
            tieneHorario: true,
            diaSemana: 6,
            horaInicio: '08:00',
            horaFin: '12:00',
          },
        ],
      } as any);

      await expect(
        service.registrarAsistencia({
          voluntarioId: 1,
          fecha: '2026-12-05',
          asistio: true,
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('rechaza con HttpError 400 si el voluntario no tiene asignado ese día en su horario vigente', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            voluntarioId: 1,
            nombreCompleto: 'Juan Pérez',
            carnetIdentidad: '1111111 LP',
            tipoVinculacion: 'Voluntario',
            estadoPeriodo: 'Activo',
            tieneHorario: false,
            diaSemana: null,
            horaInicio: null,
            horaFin: null,
          },
        ],
      } as any);

      await expect(
        service.registrarAsistencia({
          voluntarioId: 1,
          fecha: '2026-12-05',
          asistio: false,
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('rechaza con HttpError 409 si ya existe asistencia para el voluntario en esa fecha', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              voluntarioId: 1,
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              estadoPeriodo: 'Activo',
              tieneHorario: true,
              diaSemana: 6,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
          ],
        } as any)
        .mockResolvedValueOnce({ rows: [{ id: 20 }] } as any);

      await expect(
        service.registrarAsistencia({
          voluntarioId: 1,
          fecha: '2026-12-05',
          asistio: true,
        })
      ).rejects.toMatchObject({
        statusCode: 409,
      });
    });
  });

  describe('actualizarAsistencia', () => {
    it('actualiza el estado Presente/Ausente y retorna el registro actualizado', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 20,
              voluntarioId: 1,
              fecha: '2026-12-05',
              asistio: false,
            },
          ],
        } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              diaSemana: 6,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
          ],
        } as any);

      const updated = await service.actualizarAsistencia(20, { asistio: false });

      expect(updated.asistio).toBe(false);
      expect(updated.estadoAsistencia).toBe('Ausente');
    });

    it('lanza HttpError 404 si el registro de asistencia no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(service.actualizarAsistencia(999, { asistio: true })).rejects.toMatchObject({
        statusCode: 404,
        message: 'Registro de asistencia no encontrado',
      });
    });
  });
});