import jwt from 'jsonwebtoken';
import request, { type Response } from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { query } from '../src/config/db';
import { HttpError } from '../src/middlewares/error.middleware';
import { reportesService } from '../src/services/reportes.service';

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

function binaryParser(
  res: Response,
  callback: (err: Error | null, data: Buffer) => void
): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer | string) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  });
  res.on('end', () => {
    callback(null, Buffer.concat(chunks));
  });
  res.on('error', (err: Error) => {
    callback(err, Buffer.alloc(0));
  });
}

function getBinaryBody(body: unknown): Buffer {
  if (Buffer.isBuffer(body)) {
    return body;
  }
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
    return Buffer.from(body as ArrayBuffer);
  }
  throw new Error('La respuesta binaria no contiene un Buffer válido');
}

describe('Rutas de Reportes (/api/reportes)', () => {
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
    it('responde 401 en GET /api/reportes/voluntarios/excel sin token JWT', async () => {
      const res = await request(app).get('/api/reportes/voluntarios/excel');
      expect(res.status).toBe(401);
    });

    it('responde 401 en GET /api/reportes/voluntarios/pdf sin token JWT', async () => {
      const res = await request(app).get('/api/reportes/voluntarios/pdf');
      expect(res.status).toBe(401);
    });

    it('responde 401 en GET /api/reportes/actas/:periodoId sin token JWT', async () => {
      const res = await request(app).get('/api/reportes/actas/1');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/reportes/voluntarios/excel', () => {
    it('genera y descarga el archivo Excel filtrado por estado (200)', async () => {
      const fakeXlsx = Buffer.from('PK\x03\x04fake-xlsx-content');

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);
      const spy = vi
        .spyOn(reportesService, 'generarReporteVoluntariosExcel')
        .mockResolvedValueOnce(fakeXlsx);

      const res = await request(app)
        .get('/api/reportes/voluntarios/excel')
        .query({ estado: 'Activo' })
        .set('Authorization', `Bearer ${validToken}`)
        .buffer(true)
        .parse(binaryParser);

      const bodyBuffer = getBinaryBody(res.body);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith({ estado: 'Activo' });
      expect(res.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(res.headers['content-disposition']).toContain(
        'attachment; filename="reporte_voluntarios_activo_'
      );
      expect(res.headers['content-disposition']).toContain('.xlsx"');
      expect(Buffer.isBuffer(bodyBuffer)).toBe(true);
      expect(bodyBuffer.length).toBe(fakeXlsx.length);
    });

    it('responde 400 si el estado enviado no es válido', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);

      const res = await request(app)
        .get('/api/reportes/voluntarios/excel')
        .query({ estado: 'Suspendido' })
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/reportes/voluntarios/pdf', () => {
    it('genera y descarga el archivo PDF general sin filtro de estado (200)', async () => {
      const fakePdf = Buffer.from('%PDF-1.4 fake pdf content');

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);
      const spy = vi
        .spyOn(reportesService, 'generarReporteVoluntariosPdf')
        .mockResolvedValueOnce(fakePdf);

      const res = await request(app)
        .get('/api/reportes/voluntarios/pdf')
        .set('Authorization', `Bearer ${validToken}`)
        .buffer(true)
        .parse(binaryParser);

      const bodyBuffer = getBinaryBody(res.body);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith({});
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toContain(
        'attachment; filename="reporte_voluntarios_general_'
      );
      expect(res.headers['content-disposition']).toContain('.pdf"');
      expect(Buffer.isBuffer(bodyBuffer)).toBe(true);
      expect(bodyBuffer.toString('ascii')).toContain('%PDF-1.4');
    });

    it('pasa filtro estado=Finalizado al servicio de PDF (200)', async () => {
      const fakePdf = Buffer.from('%PDF-1.4 fake pdf content');

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);
      const spy = vi
        .spyOn(reportesService, 'generarReporteVoluntariosPdf')
        .mockResolvedValueOnce(fakePdf);

      const res = await request(app)
        .get('/api/reportes/voluntarios/pdf')
        .query({ estado: 'Finalizado' })
        .set('Authorization', `Bearer ${validToken}`)
        .buffer(true)
        .parse(binaryParser);

      const bodyBuffer = getBinaryBody(res.body);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith({ estado: 'Finalizado' });
      expect(bodyBuffer.length).toBe(fakePdf.length);
      expect(res.headers['content-disposition']).toContain('reporte_voluntarios_finalizado_');
    });
  });

  describe('GET /api/reportes/actas/:periodoId', () => {
    it('genera y descarga el acta PDF de finalización para un periodo válido (200)', async () => {
      const fakePdf = Buffer.from('%PDF-1.4 fake acta pdf content');

      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);
      const spy = vi
        .spyOn(reportesService, 'generarActaFinalizacionPdf')
        .mockResolvedValueOnce({
          buffer: fakePdf,
          nombreCompleto: 'Luis Ruben Zelaya Rivera',
        });

      const res = await request(app)
        .get('/api/reportes/actas/3')
        .set('Authorization', `Bearer ${validToken}`)
        .buffer(true)
        .parse(binaryParser);

      const bodyBuffer = getBinaryBody(res.body);

      expect(res.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(3, 'Admin Casa Amandita');
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toContain(
        'attachment; filename="acta_finalizacion_luis_ruben_zelaya_rivera.pdf"'
      );
      expect(res.headers['content-disposition']).not.toContain('periodo');
      expect(Buffer.isBuffer(bodyBuffer)).toBe(true);
      expect(bodyBuffer.toString('ascii')).toContain('%PDF-1.4');
    });

    it('responde 400 si periodoId no es un entero positivo', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);

      const res = await request(app)
        .get('/api/reportes/actas/abc')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Identificador de periodo inválido');
    });

    it('propaga 400 cuando el periodo no está Finalizado', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [mockAdminAuth] } as never);
      vi.spyOn(reportesService, 'generarActaFinalizacionPdf').mockRejectedValueOnce(
        new HttpError(
          400,
          'Solo se pueden generar actas de finalización para periodos con estado Finalizado'
        )
      );

      const res = await request(app)
        .get('/api/reportes/actas/5')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Finalizado');
    });
  });
});