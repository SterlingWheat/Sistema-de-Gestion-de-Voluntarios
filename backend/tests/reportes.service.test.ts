import fs from 'node:fs';
import zlib from 'node:zlib';
import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '../src/config/db';
import { ReportesService } from '../src/services/reportes.service';
import { voluntarioService } from '../src/services/voluntario.service';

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

function decodeHexChunksInStream(streamText: string): string {
  return streamText.replace(/\[([^\]]*)\]\s*TJ/g, (_match, inside: string) => {
    const decoded = inside.replace(/<([0-9a-fA-F]+)>/g, (_m, hex: string) => {
      const cleanHex = hex.length % 2 === 0 ? hex : `${hex}0`;
      return Buffer.from(cleanHex, 'hex').toString('latin1');
    });
    return `${decoded}\n`;
  });
}

function extractDecompressedPdfText(pdfBuffer: Buffer): string {
  const raw = pdfBuffer.toString('latin1');
  const parts: string[] = [raw];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null = streamRegex.exec(raw);
  while (match !== null) {
    const streamData = Buffer.from(match[1] ?? '', 'latin1');
    let inflated = match[1] ?? '';
    try {
      inflated = zlib.inflateSync(streamData).toString('latin1');
    } catch {
      // Si el stream no está comprimido con FlateDecode, conservar texto directo
    }
    parts.push(inflated);
    parts.push(decodeHexChunksInStream(inflated));
    match = streamRegex.exec(raw);
  }

  return parts.join('\n');
}

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return copy.buffer;
}

describe('ReportesService', () => {
  let service: ReportesService;

  const mockVoluntarios = [
    {
      id: 1,
      nombreCompleto: 'Luis Ruben Zelaya Rivera',
      carnetIdentidad: '8194116',
      celular: '7666552',
      institucion: 'Universidad Católica Boliviana',
      carrera: 'Ingeniería en Sistemas',
      tipoVinculacion: 'Voluntario' as const,
      entregoCertificadoNacimiento: true,
      firmoCodigoConducta: true,
      periodoId: 4,
      fechaIngreso: '2026-12-06',
      fechaConclusion: null,
      estadoPeriodo: 'Activo' as const,
    },
    {
      id: 2,
      nombreCompleto: 'Ricardo Tomas Camacho Montalvo',
      carnetIdentidad: '1511616',
      celular: '78561964',
      institucion: 'Universidad Católica Boliviana',
      carrera: 'Psicología',
      tipoVinculacion: 'Pasante' as const,
      entregoCertificadoNacimiento: false,
      firmoCodigoConducta: true,
      periodoId: 5,
      fechaIngreso: '2026-12-07',
      fechaConclusion: null,
      estadoPeriodo: 'Inactivo' as const,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReportesService();
  });

  describe('generarReporteVoluntariosExcel', () => {
    it('genera un libro Excel válido con los encabezados y filas de los voluntarios filtrados', async () => {
      const listSpy = vi
        .spyOn(voluntarioService, 'listVoluntarios')
        .mockResolvedValueOnce([mockVoluntarios[0]!]);

      const buffer = await service.generarReporteVoluntariosExcel({ estado: 'Activo' });

      expect(listSpy).toHaveBeenCalledWith({ estado: 'Activo' });
      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.length).toBeGreaterThan(0);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(toArrayBuffer(buffer));

      const sheet = workbook.getWorksheet('Voluntarios');
      expect(sheet).toBeDefined();
      expect(sheet?.getCell('A1').value).toContain('REPORTE GENERAL DE VOLUNTARIOS');
      expect(sheet?.getCell('A2').value).toContain('Estado: Activo');
      expect(sheet?.getRow(4).getCell(2).value).toBe('Nombre Completo');
      expect(sheet?.getRow(5).getCell(2).value).toBe('Luis Ruben Zelaya Rivera');
      expect(sheet?.getRow(5).getCell(8).value).toBe('Activo');
    });
  });

  describe('generarReporteVoluntariosPdf', () => {
    it('genera un documento PDF válido (%PDF-) con el listado de voluntarios', async () => {
      const listSpy = vi
        .spyOn(voluntarioService, 'listVoluntarios')
        .mockResolvedValueOnce(mockVoluntarios);

      const buffer = await service.generarReporteVoluntariosPdf({});

      expect(listSpy).toHaveBeenCalledWith({});
      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.length).toBeGreaterThan(200);
      expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('genera un documento PDF válido incluso cuando la lista filtrada está vacía', async () => {
      vi.spyOn(voluntarioService, 'listVoluntarios').mockResolvedValueOnce([]);

      const buffer = await service.generarReporteVoluntariosPdf({ estado: 'Finalizado' });

      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });
  });

  describe('generarActaFinalizacionPdf', () => {
    it('genera un PDF válido (%PDF-) usando logo-documento.jpeg, hora de Bolivia (UTC-4) y sin referencias a periodo', async () => {
      vi.useFakeTimers();
      // 2026-12-09 00:51:41 UTC => 2026-12-08 20:51:41 en America/La_Paz (UTC-4)
      vi.setSystemTime(new Date('2026-12-09T00:51:41.000Z'));

      const actualExistsSync = fs.existsSync.bind(fs);
      const existsSpy = vi.spyOn(fs, 'existsSync').mockImplementation((target) => {
        if (String(target).endsWith('logo-documento.jpeg')) {
          return true;
        }
        return actualExistsSync(target);
      });

      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            periodoId: 2,
            voluntarioId: 2,
            nombreCompleto: 'Ricardo Tomas Camacho Montalvo',
            carnetIdentidad: '1511616',
            institucion: 'Universidad Católica Boliviana',
            carrera: 'Psicología',
            tipoVinculacion: 'Pasante',
            fechaIngreso: '2026-12-06',
            fechaConclusion: '2026-12-06',
            estadoPeriodo: 'Finalizado',
          },
        ],
      } as never);

      try {
        const result = await service.generarActaFinalizacionPdf(2, 'Admin Casa Amandita');

        expect(result.nombreCompleto).toBe('Ricardo Tomas Camacho Montalvo');
        expect(Buffer.isBuffer(result.buffer)).toBe(true);
        expect(result.buffer.length).toBeGreaterThan(200);
        expect(result.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
        expect(existsSpy).toHaveBeenCalled();
        expect(
          existsSpy.mock.calls.some((call) => String(call[0]).endsWith('logo-documento.jpeg'))
        ).toBe(true);

        const pdfText = extractDecompressedPdfText(result.buffer);
        expect(pdfText).toContain('2026-12-08 20:51:41');
        expect(pdfText.toLowerCase()).not.toContain('periodo');
      } finally {
        vi.useRealTimers();
      }
    });

    it('lanza HttpError 404 si el periodo no existe', async () => {
      vi.mocked(query).mockResolvedValueOnce({ rows: [] } as never);

      await expect(service.generarActaFinalizacionPdf(999)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Periodo de voluntariado no encontrado',
      });
    });

    it('lanza HttpError 400 si el periodo no tiene estado Finalizado', async () => {
      vi.mocked(query).mockResolvedValueOnce({
        rows: [
          {
            periodoId: 5,
            voluntarioId: 2,
            nombreCompleto: 'Ricardo Tomas Camacho Montalvo',
            carnetIdentidad: '1511616',
            institucion: 'Universidad Católica Boliviana',
            carrera: 'Psicología',
            tipoVinculacion: 'Pasante',
            fechaIngreso: '2026-12-07',
            fechaConclusion: null,
            estadoPeriodo: 'Activo',
          },
        ],
      } as never);

      await expect(service.generarActaFinalizacionPdf(5)).rejects.toMatchObject({
        statusCode: 400,
        message:
          'Solo se pueden generar actas de finalización para periodos con estado Finalizado',
      });
    });
  });
});