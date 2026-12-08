import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import {
  type ListVoluntariosQuery,
  type VoluntarioSummary,
  voluntarioService,
} from './voluntario.service';

function formatDocEstado(vol: VoluntarioSummary): string {
  const copia = vol.entregoCertificadoNacimiento ? 'Carnet: Entregado' : 'Carnet: Pendiente';
  const codigo = vol.firmoCodigoConducta ? 'Código: Firmado' : 'Código: Pendiente';
  return `${copia} | ${codigo}`;
}

function formatEstadoLabel(estado?: string | null): string {
  if (!estado) return 'Todos los estados';
  return estado;
}

function formatGeneratedDate(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export class ReportesService {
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
      to: { row: Math.max(headerRowIndex, headerRowIndex + voluntarios.length), column: headers.length },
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
          horizontal: colNumber === 1 || colNumber === 7 || colNumber === 8 || colNumber === 9 ? 'center' : 'left',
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
            .text('CASA AMANDITA DEL ADULTO MAYOR — REPORTE GENERAL DE VOLUNTARIOS', startX, y, {
              width: pageWidth,
            });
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