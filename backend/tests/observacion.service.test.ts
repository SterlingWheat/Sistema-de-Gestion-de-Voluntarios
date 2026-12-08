import { beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { ObservacionService } from '../src/services/observacion.service';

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

describe('ObservacionService', () => {
  let service: ObservacionService;

  const sampleRow = {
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
    fechaCreacion: '2026-12-05 08:15:00+00',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ObservacionService();
  });

  describe('listObservaciones y getHistorialVoluntario', () => {
    it('construye filtro por voluntarioId en listObservaciones', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [sampleRow] } as any);

      const list = await service.listObservaciones({ voluntarioId: 1 });

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE o.voluntario_id = $1'),
        [1]
      );
      expect(list).toEqual([sampleRow]);
    });

    it('lanza HttpError 404 en getHistorialVoluntario si el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(service.getHistorialVoluntario(999)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Voluntario no encontrado',
      });
    });

    it('retorna el historial de observaciones y totalObservaciones del voluntario', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [{ id: 1, nombreCompleto: 'Juan Pérez', carnetIdentidad: '1111111 LP' }],
        } as any)
        .mockResolvedValueOnce({
          rows: [sampleRow],
        } as any);

      const historial = await service.getHistorialVoluntario(1);

      expect(historial).toEqual({
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        totalObservaciones: 1,
        observaciones: [sampleRow],
      });
    });
  });

  describe('crearObservacion', () => {
    it('inserta la observación con fecha, descripción y administradorId y retorna el detalle', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [{ id: 1 }] } as any) // voluntario existe
        .mockResolvedValueOnce({ rows: [{ id: 2 }] } as any) // administrador existe
        .mockResolvedValueOnce({ rows: [{ id: 1 }] } as any) // INSERT observacion
        .mockResolvedValueOnce({ rows: [sampleRow] } as any); // getObservacionById

      const created = await service.crearObservacion(
        {
          voluntarioId: 1,
          fecha: '2026-12-05',
          descripcion: 'Llegó tarde a su jornada.',
        },
        2
      );

      expect(query).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining('INSERT INTO observacion'),
        [1, 2, '2026-12-05', 'Llegó tarde a su jornada.']
      );
      expect(created).toEqual(sampleRow);
    });

    it('lanza HttpError 404 si el voluntario no existe al crear observación', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(
        service.crearObservacion(
          {
            voluntarioId: 999,
            fecha: '2026-12-05',
            descripcion: 'Llegó tarde a su jornada.',
          },
          2
        )
      ).rejects.toMatchObject({
        statusCode: 404,
        message: 'Voluntario no encontrado',
      });
    });

    it('lanza HttpError 400 si PostgreSQL reporta violación CHECK (23514)', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [{ id: 1 }] } as any)
        .mockResolvedValueOnce({ rows: [{ id: 2 }] } as any)
        .mockRejectedValueOnce({ code: '23514' });

      await expect(
        service.crearObservacion(
          {
            voluntarioId: 1,
            fecha: '2026-12-05',
            descripcion: 'Observación',
          },
          2
        )
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });
  });

  describe('actualizarObservacion y eliminarObservacion', () => {
    it('actualiza fecha y descripción de una observación existente', async () => {
      const updatedRow = {
        ...sampleRow,
        fecha: '2026-12-06',
        descripcion: 'Solicitó modificar su horario.',
      };

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [{ id: 1, fecha: '2026-12-05' }] } as any)
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({ rows: [updatedRow] } as any);

      const updated = await service.actualizarObservacion(1, {
        fecha: '2026-12-06',
        descripcion: 'Solicitó modificar su horario.',
      });

      expect(updated.fecha).toBe('2026-12-06');
      expect(updated.descripcion).toBe('Solicitó modificar su horario.');
    });

    it('lanza HttpError 404 al actualizar una observación inexistente', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(
        service.actualizarObservacion(999, {
          descripcion: 'Nueva descripción',
        })
      ).rejects.toMatchObject({
        statusCode: 404,
        message: 'Observación no encontrada',
      });
    });

    it('elimina una observación existente y retorna su registro', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [sampleRow] } as any) // getObservacionById
        .mockResolvedValueOnce({ rows: [{ id: 1 }] } as any); // DELETE

      const deleted = await service.eliminarObservacion(1);

      expect(deleted).toEqual(sampleRow);
      expect(query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('DELETE FROM observacion'),
        [1]
      );
    });

    it('lanza HttpError 404 al eliminar una observación inexistente', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(service.eliminarObservacion(999)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Observación no encontrada',
      });
    });
  });
});