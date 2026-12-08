import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ApiClientError } from '../services/api';
import { dashboardService } from '../services/dashboard.service';
import { reportesService } from '../services/reportes.service';
import type { DashboardKpisResponse, FormatoReporte, ReporteVoluntariosParams } from '../types/dashboard';
import type { EstadoPeriodo } from '../types/voluntario';

const BOLIVIA_TIMEZONE = 'America/La_Paz';

function getLocalTodayIso(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOLIVIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';

  return `${year}-${month}-${day}`;
}

export const useDashboardStore = defineStore('dashboard', () => {
  const fechaReferencia = ref<string>(getLocalTodayIso());
  const kpis = ref<DashboardKpisResponse | null>(null);

  const loadingKpis = ref<boolean>(false);
  const errorKpis = ref<string | null>(null);

  const filtroEstadoReporte = ref<EstadoPeriodo | ''>('');
  const downloadingFormato = ref<FormatoReporte | null>(null);
  const reporteError = ref<string | null>(null);
  const reporteSuccess = ref<string | null>(null);

  function clearReporteFeedback(): void {
    reporteError.value = null;
    reporteSuccess.value = null;
  }

  async function fetchKpis(fecha?: string): Promise<DashboardKpisResponse | null> {
    const targetFecha = (fecha ?? fechaReferencia.value).trim();
    if (targetFecha) {
      fechaReferencia.value = targetFecha;
    }

    loadingKpis.value = true;
    errorKpis.value = null;

    try {
      const data = await dashboardService.getKpis(targetFecha || undefined);
      kpis.value = data;
      fechaReferencia.value = data.fechaReferencia;
      return data;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorKpis.value = error.message;
      } else {
        errorKpis.value = 'No se pudieron cargar los indicadores del dashboard.';
      }
      kpis.value = null;
      return null;
    } finally {
      loadingKpis.value = false;
    }
  }

  async function descargarReporteVoluntarios(
    formato: FormatoReporte,
    estadoOverride?: EstadoPeriodo | ''
  ): Promise<boolean> {
    if (downloadingFormato.value !== null) return false;

    const estadoSeleccionado = estadoOverride !== undefined ? estadoOverride : filtroEstadoReporte.value;
    const params: ReporteVoluntariosParams = {};
    if (estadoSeleccionado) {
      params.estado = estadoSeleccionado;
    }

    downloadingFormato.value = formato;
    clearReporteFeedback();

    try {
      const result =
        formato === 'excel'
          ? await reportesService.descargarVoluntariosExcel(params)
          : await reportesService.descargarVoluntariosPdf(params);

      reporteSuccess.value = `Reporte ${formato.toUpperCase()} descargado (${result.filename}).`;
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        reporteError.value = error.message;
      } else {
        reporteError.value = `No se pudo generar el reporte en formato ${formato.toUpperCase()}.`;
      }
      return false;
    } finally {
      downloadingFormato.value = null;
    }
  }

  return {
    fechaReferencia,
    kpis,
    loadingKpis,
    errorKpis,
    filtroEstadoReporte,
    downloadingFormato,
    reporteError,
    reporteSuccess,
    clearReporteFeedback,
    fetchKpis,
    descargarReporteVoluntarios,
  };
});