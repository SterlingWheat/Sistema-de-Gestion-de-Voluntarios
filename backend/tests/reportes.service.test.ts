import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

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
});