import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pool, query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { VoluntarioService } from '../src/services/voluntario.service';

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

describe('VoluntarioService', () => {
  let voluntarioService: VoluntarioService;

  const validCreateInput = {
    nombreCompleto: 'Sofía Alejandra Mendoza Paz',
    carnetIdentidad: '7418529 LP',
    celular: '72011445',
    institucion: 'Universidad Mayor de San Andrés',
    carrera: 'Enfermería',
    tipoVinculacion: 'Voluntario' as const,
    fechaIngreso: '2026-04-01',
    fechaConclusion: null,
    entregoCertificadoNacimiento: false,
    firmoCodigoConducta: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    voluntarioService = new VoluntarioService();
  });

  describe('createVoluntario', () => {
    it('inserta el voluntario y su periodo inicial en una transacción y retorna el detalle', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({
            rows: [
              {
                id: 7,
                nombreCompleto: validCreateInput.nombreCompleto,
                carnetIdentidad: validCreateInput.carnetIdentidad,
                celular: validCreateInput.celular,
                institucion: validCreateInput.institucion,
                carrera: validCreateInput.carrera,
                tipoVinculacion: 'Voluntario',
                entregoCertificadoNacimiento: false,
                firmoCodigoConducta: true,
              },
            ],
          }) // INSERT voluntario
          .mockResolvedValueOnce({
            rows: [
              {
                id: 3,
                voluntarioId: 7,
                fechaIngreso: '2026-04-01',
                fechaConclusion: null,
                estado: 'Activo',
              },
            ],
          }) // INSERT periodo_voluntariado
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      const created = await voluntarioService.createVoluntario(validCreateInput);

      expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('INSERT INTO voluntario'),
        [
          validCreateInput.nombreCompleto,
          validCreateInput.carnetIdentidad,
          validCreateInput.celular,
          validCreateInput.institucion,
          validCreateInput.carrera,
          'Voluntario',
          false,
          true,
        ]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining('INSERT INTO periodo_voluntariado'),
        [7, '2026-04-01', null, 'Activo']
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(4, 'COMMIT');
      expect(mockClient.release).toHaveBeenCalledTimes(1);

      expect(created).toEqual({
        id: 7,
        nombreCompleto: validCreateInput.nombreCompleto,
        carnetIdentidad: validCreateInput.carnetIdentidad,
        celular: validCreateInput.celular,
        institucion: validCreateInput.institucion,
        carrera: validCreateInput.carrera,
        tipoVinculacion: 'Voluntario',
        entregoCertificadoNacimiento: false,
        firmoCodigoConducta: true,
        periodoId: 3,
        fechaIngreso: '2026-04-01',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
        periodos: [
          {
            id: 3,
            voluntarioId: 7,
            fechaIngreso: '2026-04-01',
            fechaConclusion: null,
            estado: 'Activo',
          },
        ],
      });
    });

    it('lanza HttpError 409 si el carnet de identidad ya existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [{ id: 1 }] } as any);

      await expect(voluntarioService.createVoluntario(validCreateInput)).rejects.toMatchObject({
        statusCode: 409,
        message: 'El carnet de identidad ya está registrado',
      });
      expect(pool.connect).not.toHaveBeenCalled();
    });

    it('ejecuta ROLLBACK y lanza HttpError 409 si PostgreSQL reporta violación única (23505)', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockRejectedValueOnce({ code: '23505' }) // falla en INSERT
          .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(voluntarioService.createVoluntario(validCreateInput)).rejects.toMatchObject({
        statusCode: 409,
        message: 'El carnet de identidad ya está registrado',
      });

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });
  });

  describe('listVoluntarios', () => {
    it('construye los filtros dinámicos de búsqueda, tipo de vinculación y estado', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      const result = await voluntarioService.listVoluntarios({
        q: '7418529',
        tipoVinculacion: 'Voluntario',
        estado: 'Activo',
      });

      expect(result).toEqual([]);
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('ILIKE $1'),
        ['%7418529%', 'Voluntario', 'Activo']
      );
    });
  });

  describe('getVoluntarioById, updateVoluntario y updateDocumentacion', () => {
    it('lanza HttpError 404 cuando el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValue({ rows: [] } as any);

      await expect(voluntarioService.getVoluntarioById(999)).rejects.toBeInstanceOf(HttpError);
      await expect(voluntarioService.getVoluntarioById(999)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Voluntario no encontrado',
      });
    });

    it('lanza HttpError 409 si al editar se intenta asignar un CI usado por otro voluntario', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              entregoCertificadoNacimiento: false,
              firmoCodigoConducta: false,
              estadoPeriodo: 'Activo',
            },
          ],
        } as any)
        .mockResolvedValueOnce({ rows: [{ id: 5 }] } as any);

      await expect(
        voluntarioService.updateVoluntario(2, {
          nombreCompleto: 'Diego Quispe',
          carnetIdentidad: '1111111 LP',
          celular: '70000001',
          institucion: 'EMI',
          carrera: 'Ingeniería de Sistemas',
          tipoVinculacion: 'Pasante',
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        message: 'El carnet de identidad ya está registrado por otro voluntario',
      });
    });

    it('rechaza con HttpError 400 al editar información personal si el voluntario está Inactivo o Finalizado', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            id: 2,
            entregoCertificadoNacimiento: true,
            firmoCodigoConducta: true,
            estadoPeriodo: 'Inactivo',
          },
        ],
      } as any);

      await expect(
        voluntarioService.updateVoluntario(2, {
          nombreCompleto: 'Diego Quispe Editado',
          carnetIdentidad: '2222222 LP',
          celular: '70000002',
          institucion: 'EMI',
          carrera: 'Ingeniería de Sistemas',
          tipoVinculacion: 'Pasante',
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });

      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            id: 2,
            entregoCertificadoNacimiento: true,
            firmoCodigoConducta: true,
            estadoPeriodo: 'Finalizado',
          },
        ],
      } as any);

      await expect(
        voluntarioService.updateVoluntario(2, {
          nombreCompleto: 'Diego Quispe Editado',
          carnetIdentidad: '2222222 LP',
          celular: '70000002',
          institucion: 'EMI',
          carrera: 'Ingeniería de Sistemas',
          tipoVinculacion: 'Pasante',
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('actualiza los datos personales y retorna el voluntario actualizado', async () => {
      const updatedSummary = {
        id: 2,
        nombreCompleto: 'Diego Quispe Editado',
        carnetIdentidad: '2222222 LP',
        celular: '70000002',
        institucion: 'EMI',
        carrera: 'Ingeniería de Sistemas',
        tipoVinculacion: 'Pasante',
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 8,
        fechaIngreso: '2026-03-10',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
      };

      const periodos = [
        {
          id: 8,
          voluntarioId: 2,
          fechaIngreso: '2026-03-10',
          fechaConclusion: null,
          estado: 'Activo',
        },
      ];

      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              entregoCertificadoNacimiento: true,
              firmoCodigoConducta: true,
              estadoPeriodo: 'Activo',
            },
          ],
        } as any) // existe voluntario y editable
        .mockResolvedValueOnce({ rows: [] } as any) // sin duplicados
        .mockResolvedValueOnce({ rows: [] } as any) // UPDATE voluntario
        .mockResolvedValueOnce({ rows: [updatedSummary] } as any) // getById summary
        .mockResolvedValueOnce({ rows: periodos } as any); // getById periodos

      const updated = await voluntarioService.updateVoluntario(2, {
        nombreCompleto: 'Diego Quispe Editado',
        carnetIdentidad: '2222222 LP',
        celular: '70000002',
        institucion: 'EMI',
        carrera: 'Ingeniería de Sistemas',
        tipoVinculacion: 'Pasante',
      });

      expect(updated.nombreCompleto).toBe('Diego Quispe Editado');
      expect(updated.celular).toBe('70000002');
      expect(updated.periodos).toEqual(periodos);
    });

    it('rechaza con HttpError 400 al actualizar documentación si el voluntario está Inactivo o Finalizado', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            id: 2,
            entregoCertificadoNacimiento: false,
            firmoCodigoConducta: false,
            estadoPeriodo: 'Inactivo',
          },
        ],
      } as any);

      await expect(
        voluntarioService.updateDocumentacion(2, {
          entregoCertificadoNacimiento: true,
          firmoCodigoConducta: true,
        })
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('actualiza el cumplimiento documental y retorna el detalle del voluntario', async () => {
      const detailSummary = {
        id: 2,
        nombreCompleto: 'Diego Quispe',
        carnetIdentidad: '2222222 LP',
        celular: '70000002',
        institucion: 'EMI',
        carrera: 'Ingeniería de Sistemas',
        tipoVinculacion: 'Pasante',
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 8,
        fechaIngreso: '2026-03-10',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
      };

      const periodos = [
        {
          id: 8,
          voluntarioId: 2,
          fechaIngreso: '2026-03-10',
          fechaConclusion: null,
          estado: 'Activo',
        },
      ];

      vi.mocked(query)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              entregoCertificadoNacimiento: false,
              firmoCodigoConducta: false,
              estadoPeriodo: 'Activo',
            },
          ],
        } as any) // ensureVoluntarioEditable
        .mockResolvedValueOnce({ rows: [{ id: 2 }] } as any) // UPDATE voluntario
        .mockResolvedValueOnce({ rows: [detailSummary] } as any) // getById summary
        .mockResolvedValueOnce({ rows: periodos } as any); // getById periodos

      const updatedDoc = await voluntarioService.updateDocumentacion(2, {
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
      });

      expect(query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('entrego_certificado_nacimiento = $1'),
        [true, true, 2]
      );
      expect(updatedDoc.entregoCertificadoNacimiento).toBe(true);
      expect(updatedDoc.firmoCodigoConducta).toBe(true);
    });

    it('lanza HttpError 404 en updateDocumentacion si el voluntario no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as any);

      await expect(
        voluntarioService.updateDocumentacion(999, {
          entregoCertificadoNacimiento: true,
          firmoCodigoConducta: false,
        })
      ).rejects.toMatchObject({
        statusCode: 404,
        message: 'Voluntario no encontrado',
      });
    });
  });

  describe('Módulo 5: updateEstadoVoluntario y reactivateVoluntario', () => {
    it('cambia de Activo a Inactivo dentro del periodo vigente', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // voluntario existe
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                id: 10,
                estado: 'Activo',
                fechaIngreso: '2026-02-10',
                fechaConclusion: null,
              },
            ],
          }) // periodo actual
          .mockResolvedValueOnce({ rows: [] }) // UPDATE periodo_voluntariado
          .mockResolvedValueOnce({
            rows: [
              {
                id: 1,
                nombreCompleto: 'Mateo Rojas',
                carnetIdentidad: '6123456 LP',
                celular: '76543219',
                institucion: 'UMSA',
                carrera: 'Trabajo Social',
                tipoVinculacion: 'Pasante',
                entregoCertificadoNacimiento: true,
                firmoCodigoConducta: true,
                periodoId: 10,
                fechaIngreso: '2026-02-10',
                fechaConclusion: null,
                estadoPeriodo: 'Inactivo',
              },
            ],
          }) // summary
          .mockResolvedValueOnce({
            rows: [
              {
                id: 10,
                voluntarioId: 1,
                fechaIngreso: '2026-02-10',
                fechaConclusion: null,
                estado: 'Inactivo',
              },
            ],
          }) // periodos
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      const result = await voluntarioService.updateEstadoVoluntario(1, { estado: 'Inactivo' });

      expect(result.estadoPeriodo).toBe('Inactivo');
      expect(result.fechaConclusion).toBeNull();
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });

    it('finaliza el periodo vigente con fecha de conclusión y cierra horarios activos', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                id: 10,
                estado: 'Activo',
                fechaIngreso: '2026-02-10',
                fechaConclusion: null,
              },
            ],
          }) // periodo actual
          .mockResolvedValueOnce({ rows: [] }) // UPDATE periodo_voluntariado
          .mockResolvedValueOnce({ rows: [] }) // UPDATE horario fecha_hasta
          .mockResolvedValueOnce({
            rows: [
              {
                id: 1,
                nombreCompleto: 'Mateo Rojas',
                carnetIdentidad: '6123456 LP',
                celular: '76543219',
                institucion: 'UMSA',
                carrera: 'Trabajo Social',
                tipoVinculacion: 'Pasante',
                entregoCertificadoNacimiento: true,
                firmoCodigoConducta: true,
                periodoId: 10,
                fechaIngreso: '2026-02-10',
                fechaConclusion: '2026-08-15',
                estadoPeriodo: 'Finalizado',
              },
            ],
          }) // summary
          .mockResolvedValueOnce({
            rows: [
              {
                id: 10,
                voluntarioId: 1,
                fechaIngreso: '2026-02-10',
                fechaConclusion: '2026-08-15',
                estado: 'Finalizado',
              },
            ],
          }) // periodos
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      const result = await voluntarioService.updateEstadoVoluntario(1, {
        estado: 'Finalizado',
        fechaConclusion: '2026-08-15',
      });

      expect(result.estadoPeriodo).toBe('Finalizado');
      expect(result.fechaConclusion).toBe('2026-08-15');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        5,
        expect.stringContaining('UPDATE horario'),
        [1, '2026-08-15']
      );
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('reactiva un voluntario finalizado creando un nuevo periodo y conservando el anterior', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                id: 10,
                estado: 'Finalizado',
                fechaIngreso: '2025-02-10',
                fechaConclusion: '2025-08-15',
              },
            ],
          }) // último periodo finalizado
          .mockResolvedValueOnce({ rows: [] }) // INSERT nuevo periodo_voluntariado
          .mockResolvedValueOnce({
            rows: [
              {
                id: 1,
                nombreCompleto: 'Mateo Rojas',
                carnetIdentidad: '6123456 LP',
                celular: '76543219',
                institucion: 'UMSA',
                carrera: 'Trabajo Social',
                tipoVinculacion: 'Pasante',
                entregoCertificadoNacimiento: true,
                firmoCodigoConducta: true,
                periodoId: 11,
                fechaIngreso: '2026-01-05',
                fechaConclusion: null,
                estadoPeriodo: 'Activo',
              },
            ],
          }) // summary
          .mockResolvedValueOnce({
            rows: [
              {
                id: 11,
                voluntarioId: 1,
                fechaIngreso: '2026-01-05',
                fechaConclusion: null,
                estado: 'Activo',
              },
              {
                id: 10,
                voluntarioId: 1,
                fechaIngreso: '2025-02-10',
                fechaConclusion: '2025-08-15',
                estado: 'Finalizado',
              },
            ],
          }) // periodos
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      const result = await voluntarioService.reactivateVoluntario(1, {
        fechaIngreso: '2026-01-05',
      });

      expect(result.estadoPeriodo).toBe('Activo');
      expect(result.fechaIngreso).toBe('2026-01-05');
      expect(result.fechaConclusion).toBeNull();
      expect(result.periodos).toHaveLength(2);
      expect(result.periodos[1]?.fechaConclusion).toBe('2025-08-15');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        4,
        expect.stringContaining('INSERT INTO periodo_voluntariado'),
        [1, '2026-01-05']
      );
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('rechaza reactivar con HttpError 400 y ROLLBACK si el último periodo no está Finalizado', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // voluntario
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                id: 10,
                estado: 'Activo',
                fechaIngreso: '2026-02-10',
                fechaConclusion: null,
              },
            ],
          }) // periodo activo
          .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      await expect(voluntarioService.reactivateVoluntario(1, {})).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });
  });
});