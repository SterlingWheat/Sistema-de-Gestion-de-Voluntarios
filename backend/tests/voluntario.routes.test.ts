import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { pool, query } from '../src/config/db';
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

describe('Rutas de Voluntarios (/api/voluntarios)', () => {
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

  const validVoluntarioPayload = {
    nombreCompleto: 'Valeria Andrea Mamani Quispe',
    carnetIdentidad: '8392014 LP',
    celular: '71298456',
    institucion: 'Universidad Católica Boliviana',
    carrera: 'Psicología',
    tipoVinculacion: 'Voluntario',
    fechaIngreso: '2026-03-02',
    fechaConclusion: null,
    entregoCertificadoNacimiento: true,
    firmoCodigoConducta: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Protección de rutas', () => {
    it('responde 401 en GET /api/voluntarios sin token JWT', async () => {
      const res = await request(app).get('/api/voluntarios');
      expect(res.status).toBe(401);
    });

    it('responde 401 en POST /api/voluntarios sin token JWT', async () => {
      const res = await request(app).post('/api/voluntarios').send(validVoluntarioPayload);
      expect(res.status).toBe(401);
    });

    it('responde 401 en GET /api/voluntarios/:id sin token JWT', async () => {
      const res = await request(app).get('/api/voluntarios/1');
      expect(res.status).toBe(401);
    });

    it('responde 401 en PUT /api/voluntarios/:id sin token JWT', async () => {
      const res = await request(app).put('/api/voluntarios/1').send(validVoluntarioPayload);
      expect(res.status).toBe(401);
    });

    it('responde 401 en PATCH /api/voluntarios/:id/documentacion sin token JWT', async () => {
      const res = await request(app).patch('/api/voluntarios/1/documentacion').send({
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
      });
      expect(res.status).toBe(401);
    });

    it('responde 401 en PATCH /api/voluntarios/:id/estado sin token JWT', async () => {
      const res = await request(app).patch('/api/voluntarios/1/estado').send({
        estado: 'Inactivo',
      });
      expect(res.status).toBe(401);
    });

    it('responde 401 en POST /api/voluntarios/:id/reactivar sin token JWT', async () => {
      const res = await request(app).post('/api/voluntarios/1/reactivar').send({
        fechaIngreso: '2026-09-01',
      });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/voluntarios', () => {
    it('registra un voluntario con su periodo inicial (201) usando transacción SQL', async () => {
      const mockClient = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({
            rows: [
              {
                id: 10,
                nombreCompleto: validVoluntarioPayload.nombreCompleto,
                carnetIdentidad: validVoluntarioPayload.carnetIdentidad,
                celular: validVoluntarioPayload.celular,
                institucion: validVoluntarioPayload.institucion,
                carrera: validVoluntarioPayload.carrera,
                tipoVinculacion: 'Voluntario',
                entregoCertificadoNacimiento: true,
                firmoCodigoConducta: true,
              },
            ],
          }) // INSERT voluntario
          .mockResolvedValueOnce({
            rows: [
              {
                id: 5,
                voluntarioId: 10,
                fechaIngreso: '2026-03-02',
                fechaConclusion: null,
                estado: 'Activo',
              },
            ],
          }) // INSERT periodo_voluntariado
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: vi.fn(),
      };

      vi.mocked(pool.connect).mockResolvedValueOnce(mockClient as any);

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminAuth] } as any) // requireAdminAuth
        .mockResolvedValueOnce({ rows: [] } as any); // verificación CI duplicado

      const res = await request(app)
        .post('/api/voluntarios')
        .set('Authorization', `Bearer ${validToken}`)
        .send(validVoluntarioPayload);

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Voluntario registrado correctamente');
      expect(res.body.voluntario).toMatchObject({
        id: 10,
        nombreCompleto: validVoluntarioPayload.nombreCompleto,
        carnetIdentidad: validVoluntarioPayload.carnetIdentidad,
        tipoVinculacion: 'Voluntario',
        fechaIngreso: '2026-03-02',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
      });
      expect(res.body.voluntario.periodos).toHaveLength(1);
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });

    it('responde 400 cuando faltan campos obligatorios o el tipo de vinculación es inválido', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .post('/api/voluntarios')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          nombreCompleto: 'Solo Nombre',
          tipoVinculacion: 'Invitado',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('responde 409 cuando el carnet de identidad ya está registrado', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminAuth] } as any)
        .mockResolvedValueOnce({ rows: [{ id: 3 }] } as any);

      const res = await request(app)
        .post('/api/voluntarios')
        .set('Authorization', `Bearer ${validToken}`)
        .send(validVoluntarioPayload);

      expect(res.status).toBe(409);
      expect(res.body.message).toBe('El carnet de identidad ya está registrado');
    });
  });

  describe('GET /api/voluntarios', () => {
    it('lista voluntarios (200) y soporta parámetros de búsqueda y filtrado', async () => {
      const mockList = [
        {
          id: 1,
          nombreCompleto: 'Mateo Rojas Condori',
          carnetIdentidad: '6123456 LP',
          celular: '76543219',
          institucion: 'UMSA',
          carrera: 'Trabajo Social',
          tipoVinculacion: 'Pasante',
          entregoCertificadoNacimiento: false,
          firmoCodigoConducta: true,
          periodoId: 1,
          fechaIngreso: '2026-02-10',
          fechaConclusion: null,
          estadoPeriodo: 'Activo',
        },
      ];

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminAuth] } as any)
        .mockResolvedValueOnce({ rows: mockList } as any);

      const res = await request(app)
        .get('/api/voluntarios')
        .query({ q: 'Mateo', tipoVinculacion: 'Pasante', estado: 'Activo' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.voluntarios).toEqual(mockList);
      expect(query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('WHERE'),
        ['%Mateo%', 'Pasante', 'Activo']
      );
    });
  });

  describe('GET /api/voluntarios/:id, PUT /api/voluntarios/:id y PATCH /api/voluntarios/:id/documentacion', () => {
    it('responde 400 si el parámetro :id no es un entero positivo', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .get('/api/voluntarios/abc')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Identificador de voluntario inválido');
    });

    it('retorna el detalle individual del voluntario y su historial de periodos (200)', async () => {
      const summaryRow = {
        id: 2,
        nombreCompleto: 'Carla Quispe Flores',
        carnetIdentidad: '9012345 CB',
        celular: '78901234',
        institucion: 'UPB',
        carrera: 'Nutrición y Dietética',
        tipoVinculacion: 'Voluntario',
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 4,
        fechaIngreso: '2026-01-15',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
      };

      const periodosRows = [
        {
          id: 4,
          voluntarioId: 2,
          fechaIngreso: '2026-01-15',
          fechaConclusion: null,
          estado: 'Activo',
        },
      ];

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminAuth] } as any)
        .mockResolvedValueOnce({ rows: [summaryRow] } as any)
        .mockResolvedValueOnce({ rows: periodosRows } as any);

      const res = await request(app)
        .get('/api/voluntarios/2')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.voluntario).toEqual({
        ...summaryRow,
        periodos: periodosRows,
      });
    });

    it('actualiza la información personal del voluntario (200)', async () => {
      const updatedSummary = {
        id: 2,
        nombreCompleto: 'Carla Quispe Flores Actualizada',
        carnetIdentidad: '9012345 CB',
        celular: '78999999',
        institucion: 'UPB',
        carrera: 'Nutrición y Dietética',
        tipoVinculacion: 'Pasante',
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 4,
        fechaIngreso: '2026-01-15',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
      };

      const periodosRows = [
        {
          id: 4,
          voluntarioId: 2,
          fechaIngreso: '2026-01-15',
          fechaConclusion: null,
          estado: 'Activo',
        },
      ];

      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminAuth] } as any) // auth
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
        .mockResolvedValueOnce({ rows: [] } as any) // sin duplicados CI
        .mockResolvedValueOnce({ rows: [] } as any) // UPDATE voluntario
        .mockResolvedValueOnce({ rows: [updatedSummary] } as any) // getById summary
        .mockResolvedValueOnce({ rows: periodosRows } as any); // getById periodos

      const res = await request(app)
        .put('/api/voluntarios/2')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          nombreCompleto: 'Carla Quispe Flores Actualizada',
          carnetIdentidad: '9012345 CB',
          celular: '78999999',
          institucion: 'UPB',
          carrera: 'Nutrición y Dietética',
          tipoVinculacion: 'Pasante',
        });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Información del voluntario actualizada correctamente');
      expect(res.body.voluntario.nombreCompleto).toBe('Carla Quispe Flores Actualizada');
      expect(res.body.voluntario.tipoVinculacion).toBe('Pasante');
    });

    it('responde 400 en PUT /api/voluntarios/:id si el voluntario está Inactivo o Finalizado', async () => {
      vi.mocked(query)
        .mockResolvedValueOnce({ rows: [mockAdminAuth] } as any)
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              entregoCertificadoNacimiento: true,
              firmoCodigoConducta: true,
              estadoPeriodo: 'Inactivo',
            },
          ],
        } as any);

      const res = await request(app)
        .put('/api/voluntarios/2')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          nombreCompleto: 'Carla Quispe Flores Actualizada',
          carnetIdentidad: '9012345 CB',
          celular: '78999999',
          institucion: 'UPB',
          carrera: 'Nutrición y Dietética',
          tipoVinculacion: 'Pasante',
        });

      expect(res.status).toBe(400);
    });

    it('actualiza la documentación del voluntario en PATCH /api/voluntarios/:id/documentacion (200)', async () => {
      const updatedDetail = {
        id: 2,
        nombreCompleto: 'Carla Quispe Flores',
        carnetIdentidad: '9012345 CB',
        celular: '78901234',
        institucion: 'UPB',
        carrera: 'Nutrición y Dietética',
        tipoVinculacion: 'Voluntario' as const,
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 4,
        fechaIngreso: '2026-01-15',
        fechaConclusion: null,
        estadoPeriodo: 'Activo' as const,
        periodos: [
          {
            id: 4,
            voluntarioId: 2,
            fechaIngreso: '2026-01-15',
            fechaConclusion: null,
            estado: 'Activo' as const,
          },
        ],
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const docSpy = vi
        .spyOn(voluntarioService, 'updateDocumentacion')
        .mockResolvedValueOnce(updatedDetail);

      const res = await request(app)
        .patch('/api/voluntarios/2/documentacion')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          entregoCertificadoNacimiento: true,
          firmoCodigoConducta: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Documentación del voluntario actualizada correctamente');
      expect(docSpy).toHaveBeenCalledWith(2, {
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
      });
      expect(res.body.voluntario).toEqual(updatedDetail);
    });
  });

  describe('Módulo 5: PATCH /api/voluntarios/:id/estado y POST /api/voluntarios/:id/reactivar', () => {
    it('cambia el estado a Inactivo o Finalizado en PATCH /api/voluntarios/:id/estado (200)', async () => {
      const finalizedDetail = {
        id: 2,
        nombreCompleto: 'Carla Quispe Flores',
        carnetIdentidad: '9012345 CB',
        celular: '78901234',
        institucion: 'UPB',
        carrera: 'Nutrición y Dietética',
        tipoVinculacion: 'Voluntario' as const,
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 4,
        fechaIngreso: '2026-01-15',
        fechaConclusion: '2026-08-15',
        estadoPeriodo: 'Finalizado' as const,
        periodos: [
          {
            id: 4,
            voluntarioId: 2,
            fechaIngreso: '2026-01-15',
            fechaConclusion: '2026-08-15',
            estado: 'Finalizado' as const,
          },
        ],
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const estadoSpy = vi
        .spyOn(voluntarioService, 'updateEstadoVoluntario')
        .mockResolvedValueOnce(finalizedDetail);

      const res = await request(app)
        .patch('/api/voluntarios/2/estado')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          estado: 'Finalizado',
          fechaConclusion: '2026-08-15',
        });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Periodo de voluntariado finalizado correctamente');
      expect(estadoSpy).toHaveBeenCalledWith(2, {
        estado: 'Finalizado',
        fechaConclusion: '2026-08-15',
      });
      expect(res.body.voluntario.estadoPeriodo).toBe('Finalizado');
      expect(res.body.voluntario.fechaConclusion).toBe('2026-08-15');
    });

    it('responde 400 en PATCH /api/voluntarios/:id/estado si el estado es inválido', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);

      const res = await request(app)
        .patch('/api/voluntarios/2/estado')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ estado: 'Suspendido' });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Datos de entrada inválidos');
    });

    it('reactiva un voluntario finalizado creando un nuevo periodo en POST /api/voluntarios/:id/reactivar (200)', async () => {
      const reactivatedDetail = {
        id: 2,
        nombreCompleto: 'Carla Quispe Flores',
        carnetIdentidad: '9012345 CB',
        celular: '78901234',
        institucion: 'UPB',
        carrera: 'Nutrición y Dietética',
        tipoVinculacion: 'Voluntario' as const,
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
        periodoId: 5,
        fechaIngreso: '2026-09-01',
        fechaConclusion: null,
        estadoPeriodo: 'Activo' as const,
        periodos: [
          {
            id: 5,
            voluntarioId: 2,
            fechaIngreso: '2026-09-01',
            fechaConclusion: null,
            estado: 'Activo' as const,
          },
          {
            id: 4,
            voluntarioId: 2,
            fechaIngreso: '2026-01-15',
            fechaConclusion: '2026-08-15',
            estado: 'Finalizado' as const,
          },
        ],
      };

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      const reactivateSpy = vi
        .spyOn(voluntarioService, 'reactivateVoluntario')
        .mockResolvedValueOnce(reactivatedDetail);

      const res = await request(app)
        .post('/api/voluntarios/2/reactivar')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ fechaIngreso: '2026-09-01' });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe(
        'Voluntario reactivado e iniciado nuevo periodo correctamente'
      );
      expect(reactivateSpy).toHaveBeenCalledWith(2, { fechaIngreso: '2026-09-01' });
      expect(res.body.voluntario.estadoPeriodo).toBe('Activo');
      expect(res.body.voluntario.periodos).toHaveLength(2);
    });

    it('propaga HttpError 400 cuando se intenta reactivar un voluntario no finalizado', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as any);
      vi.spyOn(voluntarioService, 'reactivateVoluntario').mockRejectedValueOnce(
        new HttpError(
          400,
          'Solo se puede reactivar a un voluntario cuyo último periodo esté en estado Finalizado'
        )
      );

      const res = await request(app)
        .post('/api/voluntarios/2/reactivar')
        .set('Authorization', `Bearer ${validToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Solo se puede reactivar');
    });
  });
});