import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { query } from '../config/db';
import { HttpError } from '../middlewares/error.middleware';
import {
  type EstadoPeriodo,
  type ListVoluntariosQuery,
  type TipoVinculacion,
  type VoluntarioSummary,
  voluntarioService,
} from './voluntario.service';

export interface ActaFinalizacionData {
  periodoId: number;
  voluntarioId: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion;
  fechaIngreso: string;
  fechaConclusion: string;
  estadoPeriodo: EstadoPeriodo;
}

export interface ActaPdfResult {
  buffer: Buffer;
  nombreCompleto: string;
}

const BOLIVIA_TIMEZONE = 'America/La_Paz';

function resolveLogoDocumentoPath(): string | null {
  const candidates = [
    path.resolve(__dirname, '../assets/logo-documento.jpeg'),
    path.resolve(process.cwd(), 'src/assets/logo-documento.jpeg'),
    path.resolve(process.cwd(), 'backend/src/assets/logo-documento.jpeg'),
    path.resolve(process.cwd(), 'assets/logo-documento.jpeg'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function formatDocEstado(vol: VoluntarioSummary): string {
  const copia = vol.entregoCertificadoNacimiento ? 'Carnet: Entregado' : 'Carnet: Pendiente';
  const codigo = vol.firmoCodigoConducta ? 'Código: Firmado' : 'Código: Pendiente';
  return `${copia} | ${codigo}`;
}

function formatEstadoLabel(estado?: string | null): string {
  if (!estado) return 'Todos los estados';
  return estado;
}

function formatGeneratedDate(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOLIVIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const hour = getPart('hour');
  const minute = getPart('minute');
  const second = getPart('second');

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

function formatFechaFormal(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  const meses: Record<string, string> = {
    '01': 'enero',
    '02': 'febrero',
    '03': 'marzo',
    '04': 'abril',
    '05': 'mayo',
    '06': 'junio',
    '07': 'julio',
    '08': 'agosto',
    '09': 'septiembre',
    '10': 'octubre',
    '11': 'noviembre',
    '12': 'diciembre',
  };
  const mesNombre = meses[month!] ?? month;
  return `${Number(day)} de ${mesNombre} de ${year}`;
}

export class ReportesService {
  public async obtenerDatosActaFinalizacion(periodoId: number): Promise<ActaFinalizacionData> {
    const result = await query<{
      periodoId: number;
      voluntarioId: number;
      nombreCompleto: string;
      carnetIdentidad: string;
      institucion: string;
      carrera: string;
      tipoVinculacion: TipoVinculacion;
      fechaIngreso: string;
      fechaConclusion: string | null;
      estadoPeriodo: EstadoPeriodo;
    }>(
      `SELECT
         pv.id AS "periodoId",
         v.id AS "voluntarioId",
         v.nombre_completo AS "nombreCompleto",
         v.carnet_identidad AS "carnetIdentidad",
         v.institucion AS "institucion",
         v.carrera AS "carrera",
         v.tipo_vinculacion AS "tipoVinculacion",
         TO_CHAR(pv.fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngreso",
         TO_CHAR(pv.fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusion",
         pv.estado AS "estadoPeriodo"
       FROM periodo_voluntariado pv
       INNER JOIN voluntario v ON v.id = pv.voluntario_id
       WHERE pv.id = $1
       LIMIT 1`,
      [periodoId]
    );

    const row = result.rows[0];
    if (!row) {
      throw new HttpError(404, 'Periodo de voluntariado no encontrado');
    }

    if (row.estadoPeriodo !== 'Finalizado') {
      throw new HttpError(
        400,
        'Solo se pueden generar actas de finalización para periodos con estado Finalizado'
      );
    }

    if (!row.fechaConclusion) {
      throw new HttpError(
        400,
        'El periodo finalizado no cuenta con una fecha de conclusión registrada'
      );
    }

    return {
      periodoId: row.periodoId,
      voluntarioId: row.voluntarioId,
      nombreCompleto: row.nombreCompleto,
      carnetIdentidad: row.carnetIdentidad,
      institucion: row.institucion,
      carrera: row.carrera,
      tipoVinculacion: row.tipoVinculacion,
      fechaIngreso: row.fechaIngreso,
      fechaConclusion: row.fechaConclusion,
      estadoPeriodo: row.estadoPeriodo,
    };
  }

  public async generarActaFinalizacionPdf(
    periodoId: number,
    administradoraNombre?: string
  ): Promise<ActaPdfResult> {
    const acta = await this.obtenerDatosActaFinalizacion(periodoId);
    const logoPath = resolveLogoDocumentoPath();

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'LETTER',
        margins: { top: 54, bottom: 58, left: 62, right: 62 },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const startX = doc.page.margins.left;
      const bottomLimit = doc.page.height - doc.page.margins.bottom;

      const textPrimary = '#1F1F1F';
      const textMuted = '#5A5A5A';
      const ruleColor = '#D4D4D4';

      // 1. Encabezado minimalista con logotipo de la fundación
      let y = doc.page.margins.top;
      const logoWidth = 84;
      const logoHeight = 64;
      const headerGap = 18;

      if (logoPath) {
        doc.image(logoPath, startX, y, {
          fit: [logoWidth, logoHeight],
          valign: 'center',
        });
      }

      const headerTextX = logoPath ? startX + logoWidth + headerGap : startX;
      const headerTextW = logoPath ? pageWidth - logoWidth - headerGap : pageWidth;

      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(textMuted)
        .text('FUNDACIÓN CASA AMANDITA DEL ADULTO MAYOR', headerTextX, y + 6, {
          width: headerTextW,
        });

      doc
        .font('Helvetica-Bold')
        .fontSize(15)
        .fillColor(textPrimary)
        .text('ACTA DE FINALIZACIÓN DE VOLUNTARIADO', headerTextX, y + 20, {
          width: headerTextW,
        });

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(textMuted)
        .text(`Fecha y hora de emisión: ${formatGeneratedDate()}`, headerTextX, y + 41, {
          width: headerTextW,
        });

      y += logoHeight + 16;

      // Línea divisoria limpia
      doc.save();
      doc
        .strokeColor(ruleColor)
        .lineWidth(0.9)
        .moveTo(startX, y)
        .lineTo(startX + pageWidth, y)
        .stroke();
      doc.restore();

      y += 24;

      // 2. Cuerpo formal
      const rolTexto =
        acta.tipoVinculacion === 'Pasante' ? 'el/la pasante' : 'el/la voluntario/a';

      doc
        .font('Helvetica')
        .fontSize(10.5)
        .fillColor(textPrimary)
        .lineGap(4.5)
        .text(
          `Por medio de la presente, la Fundación Casa Amandita del Adulto Mayor deja constancia de la finalización de la colaboración institucional de ${rolTexto} cuyos datos se detallan a continuación:`,
          startX,
          y,
          { width: pageWidth, align: 'justify' }
        );

      y = doc.y + 22;

      // 3. Tabla minimalista de datos identificados
      const labelColWidth = 210;
      const valueColWidth = pageWidth - labelColWidth;
      const rowPaddingY = 9;

      const filas: Array<{ label: string; value: string }> = [
        { label: 'Nombre completo del voluntario', value: acta.nombreCompleto },
        { label: 'Número de carnet de identidad', value: acta.carnetIdentidad },
        { label: 'Universidad o instituto de procedencia', value: acta.institucion },
        { label: 'Carrera', value: acta.carrera },
        { label: 'Tipo de vinculación institucional', value: acta.tipoVinculacion },
        { label: 'Fecha de inicio', value: formatFechaFormal(acta.fechaIngreso) },
        { label: 'Fecha de conclusión', value: formatFechaFormal(acta.fechaConclusion) },
      ];

      doc.save();
      doc
        .strokeColor(ruleColor)
        .lineWidth(0.75)
        .moveTo(startX, y)
        .lineTo(startX + pageWidth, y)
        .stroke();
      doc.restore();

      for (const fila of filas) {
        doc.font('Helvetica').fontSize(9.5);
        const labelH = doc.heightOfString(fila.label, { width: labelColWidth - 12 });
        doc.font('Helvetica-Bold').fontSize(10);
        const valueH = doc.heightOfString(fila.value, { width: valueColWidth - 8 });
        const rowH = Math.max(labelH, valueH) + rowPaddingY * 2;

        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor(textMuted)
          .text(fila.label, startX + 4, y + rowPaddingY, {
            width: labelColWidth - 12,
          });

        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(textPrimary)
          .text(fila.value, startX + labelColWidth + 4, y + rowPaddingY, {
            width: valueColWidth - 8,
          });

        y += rowH;

        doc.save();
        doc
          .strokeColor(ruleColor)
          .lineWidth(0.6)
          .moveTo(startX, y)
          .lineTo(startX + pageWidth, y)
          .stroke();
        doc.restore();
      }

      y += 24;

      // Párrafo de cierre
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor(textPrimary)
        .lineGap(4)
        .text(
          `Se extiende la presente acta de finalización, habiendo concluido su participación en fecha ${formatFechaFormal(acta.fechaConclusion)}, para los fines institucionales y académicos que correspondan.`,
          startX,
          y,
          { width: pageWidth, align: 'justify' }
        );

      // 4. Espacio al final del documento para la firma de la administradora
      const firmaWidth = 230;
      const firmaX = startX + (pageWidth - firmaWidth) / 2;
      const firmaLineY = Math.min(Math.max(doc.y + 72, bottomLimit - 68), bottomLimit - 42);

      doc.save();
      doc
        .strokeColor(textPrimary)
        .lineWidth(0.9)
        .moveTo(firmaX, firmaLineY)
        .lineTo(firmaX + firmaWidth, firmaLineY)
        .stroke();

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(textPrimary)
        .text(
          administradoraNombre ? administradoraNombre : 'Administradora',
          firmaX,
          firmaLineY + 7,
          { width: firmaWidth, align: 'center' }
        );

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(textMuted)
        .text(
          'Administración · Fundación Casa Amandita del Adulto Mayor',
          firmaX,
          firmaLineY + 21,
          { width: firmaWidth, align: 'center' }
        );
      doc.restore();

      doc.end();
    });

    return {
      buffer,
      nombreCompleto: acta.nombreCompleto,
    };
  }

  public async generarReporteVoluntariosExcel(
    filters: ListVoluntariosQuery = {}
  ): Promise<Buffer> {
    const voluntarios = await voluntarioService.listVoluntarios(filters);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Casa Amandita - Sistema de Gestión de Voluntarios';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Voluntarios', {
      views: [{ state: 'frozen', ySplit: 6 }],
    });

    sheet.mergeCells('A1:J1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'CASA AMANDITA DEL ADULTO MAYOR — REPORTE GENERAL DE VOLUNTARIOS';
    titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF2B211A' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(1).height = 26;

    sheet.mergeCells('A2:J2');
    const subtitleCell = sheet.getCell('A2');
    const filterSummary = [
      `Estado: ${formatEstadoLabel(filters.estado)}`,
      filters.tipoVinculacion ? `Vinculación: ${filters.tipoVinculacion}` : null,
      filters.q ? `Búsqueda: "${filters.q}"` : null,
      `Generado: ${formatGeneratedDate()}`,
      `Total registros: ${voluntarios.length}`,
    ]
      .filter(Boolean)
      .join('   |   ');
    subtitleCell.value = filterSummary;
    subtitleCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF57493E' } };
    sheet.getRow(2).height = 20;

    sheet.addRow([]);

    const headers = [
      'ID',
      'Nombre Completo',
      'Carnet de Identidad',
      'Celular',
      'Institución',
      'Carrera',
      'Vinculación',
      'Estado Periodo',
      'Fecha Ingreso',
      'Fecha Conclusión / Documentación',
    ];

    const headerRowIndex = 4;
    const headerRow = sheet.getRow(headerRowIndex);
    headerRow.values = headers;
    headerRow.height = 24;
    headerRow.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF2B211A' } };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF7E6DC' },
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFC8B6A6' } },
        bottom: { style: 'medium', color: { argb: 'FF8C7360' } },
        left: { style: 'thin', color: { argb: 'FFE2D6CC' } },
        right: { style: 'thin', color: { argb: 'FFE2D6CC' } },
      };
    });

    sheet.autoFilter = {
      from: { row: headerRowIndex, column: 1 },
      to: {
        row: Math.max(headerRowIndex, headerRowIndex + voluntarios.length),
        column: headers.length,
      },
    };

    voluntarios.forEach((vol, idx) => {
      const row = sheet.addRow([
        vol.id,
        vol.nombreCompleto,
        vol.carnetIdentidad,
        vol.celular,
        vol.institucion,
        vol.carrera,
        vol.tipoVinculacion,
        vol.estadoPeriodo ?? 'Sin periodo',
        vol.fechaIngreso ?? '—',
        `${vol.fechaConclusion ?? 'En curso'} (${formatDocEstado(vol)})`,
      ]);

      row.height = 21;
      row.font = { name: 'Calibri', size: 10, color: { argb: 'FF2B211A' } };

      const zebraColor = idx % 2 === 1 ? 'FFF4F7F4' : 'FFFFFFFF';
      row.eachCell((cell, colNumber) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: zebraColor },
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE6DDD5' } },
          bottom: { style: 'thin', color: { argb: 'FFE6DDD5' } },
          left: { style: 'thin', color: { argb: 'FFF0E8E1' } },
          right: { style: 'thin', color: { argb: 'FFF0E8E1' } },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal:
            colNumber === 1 || colNumber === 7 || colNumber === 8 || colNumber === 9
              ? 'center'
              : 'left',
          wrapText: colNumber === 2 || colNumber === 5 || colNumber === 6 || colNumber === 10,
        };
      });
    });

    const columnWidths = [7, 30, 18, 15, 28, 24, 15, 16, 15, 38];
    columnWidths.forEach((width, index) => {
      const col = sheet.getColumn(index + 1);
      col.width = width;
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  public async generarReporteVoluntariosPdf(
    filters: ListVoluntariosQuery = {}
  ): Promise<Buffer> {
    const voluntarios = await voluntarioService.listVoluntarios(filters);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 32,
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const startX = doc.page.margins.left;

      const drawHeader = (isFirstPage: boolean): number => {
        let y = doc.page.margins.top;

        if (isFirstPage) {
          doc
            .font('Helvetica-Bold')
            .fontSize(14)
            .fillColor('#2B211A')
            .text(
              'CASA AMANDITA DEL ADULTO MAYOR — REPORTE GENERAL DE VOLUNTARIOS',
              startX,
              y,
              {
                width: pageWidth,
              }
            );
          y += 20;

          const metaText = [
            `Estado: ${formatEstadoLabel(filters.estado)}`,
            filters.tipoVinculacion ? `Vinculación: ${filters.tipoVinculacion}` : null,
            filters.q ? `Búsqueda: "${filters.q}"` : null,
            `Fecha de emisión: ${formatGeneratedDate()}`,
            `Total de voluntarios: ${voluntarios.length}`,
          ]
            .filter(Boolean)
            .join('  |  ');

          doc
            .font('Helvetica')
            .fontSize(9)
            .fillColor('#57493E')
            .text(metaText, startX, y, { width: pageWidth });
          y += 18;
        } else {
          doc
            .font('Helvetica-Bold')
            .fontSize(10)
            .fillColor('#57493E')
            .text('Reporte General de Voluntarios (continuación)', startX, y, {
              width: pageWidth,
            });
          y += 14;
        }

        return y;
      };

      const columns = [
        { key: 'nombre', label: 'Nombre Completo', width: pageWidth * 0.21 },
        { key: 'ci', label: 'CI', width: pageWidth * 0.1 },
        { key: 'celular', label: 'Celular', width: pageWidth * 0.09 },
        { key: 'institucion', label: 'Institución / Carrera', width: pageWidth * 0.23 },
        { key: 'vinculacion', label: 'Vinculación', width: pageWidth * 0.09 },
        { key: 'estado', label: 'Estado', width: pageWidth * 0.09 },
        { key: 'ingreso', label: 'Ingreso', width: pageWidth * 0.09 },
        { key: 'docs', label: 'Documentación', width: pageWidth * 0.1 },
      ];

      const drawTableHeader = (y: number): number => {
        const headerHeight = 22;
        doc.save();
        doc.rect(startX, y, pageWidth, headerHeight).fill('#F7E6DC');
        doc
          .strokeColor('#C8B6A6')
          .lineWidth(0.8)
          .rect(startX, y, pageWidth, headerHeight)
          .stroke();

        let cursorX = startX;
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#2B211A');

        for (const col of columns) {
          doc.text(col.label, cursorX + 5, y + 7, {
            width: col.width - 10,
            lineBreak: false,
            ellipsis: true,
          });
          cursorX += col.width;
        }
        doc.restore();
        return y + headerHeight;
      };

      let currentY = drawHeader(true);
      currentY = drawTableHeader(currentY);

      if (voluntarios.length === 0) {
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor('#57493E')
          .text(
            'No existen registros de voluntarios que coincidan con los filtros seleccionados.',
            startX,
            currentY + 14,
            { width: pageWidth }
          );
      } else {
        const rowHeight = 24;
        const maxBottomY = doc.page.height - doc.page.margins.bottom;

        voluntarios.forEach((vol, index) => {
          if (currentY + rowHeight > maxBottomY) {
            doc.addPage();
            currentY = drawHeader(false);
            currentY = drawTableHeader(currentY);
          }

          if (index % 2 === 1) {
            doc.save();
            doc.rect(startX, currentY, pageWidth, rowHeight).fill('#F4F7F4');
            doc.restore();
          }

          doc.save();
          doc
            .strokeColor('#E6DDD5')
            .lineWidth(0.5)
            .moveTo(startX, currentY + rowHeight)
            .lineTo(startX + pageWidth, currentY + rowHeight)
            .stroke();

          const docResumen =
            vol.entregoCertificadoNacimiento && vol.firmoCodigoConducta
              ? 'Completa'
              : [
                  !vol.entregoCertificadoNacimiento ? 'Sin CI' : null,
                  !vol.firmoCodigoConducta ? 'Sin Código' : null,
                ]
                  .filter(Boolean)
                  .join(', ');

          const values: Record<string, string> = {
            nombre: vol.nombreCompleto,
            ci: vol.carnetIdentidad,
            celular: vol.celular,
            institucion: `${vol.institucion} — ${vol.carrera}`,
            vinculacion: vol.tipoVinculacion,
            estado: vol.estadoPeriodo ?? 'Sin periodo',
            ingreso: vol.fechaIngreso ?? '—',
            docs: docResumen,
          };

          let cursorX = startX;
          doc.font('Helvetica').fontSize(8).fillColor('#2B211A');

          for (const col of columns) {
            doc.text(values[col.key] ?? '', cursorX + 5, currentY + 8, {
              width: col.width - 10,
              lineBreak: false,
              ellipsis: true,
            });
            cursorX += col.width;
          }

          doc.restore();
          currentY += rowHeight;
        });
      }

      doc.end();
    });
  }
}

export const reportesService = new ReportesService();