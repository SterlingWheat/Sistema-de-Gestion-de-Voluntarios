import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ApiClientError } from '../services/api';
import { asistenciaService } from '../services/asistencia.service';
import type {
  AsistenciaDiariaItem,
  AsistenciaRegistro,
  HistorialAsistenciaVoluntarioResponse,
  ListAsistenciasParams,
} from '../types/asistencia';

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

export const useAsistenciaStore = defineStore('asistencia', () => {
  const fechaSeleccionada = ref<string>(getLocalTodayIso());
  const diaSemana = ref<number>(0);
  const esDomingo = ref<boolean>(false);
  const habilitados = ref<AsistenciaDiariaItem[]>([]);

  const registrosFiltrados = ref<AsistenciaRegistro[]>([]);
  const historialVoluntario = ref<HistorialAsistenciaVoluntarioResponse | null>(null);

  const loadingDiaria = ref<boolean>(false);
  const loadingConsulta = ref<boolean>(false);
  const loadingHistorial = ref<boolean>(false);
  const savingId = ref<number | null>(null);

  const errorMessage = ref<string | null>(null);
  const consultaErrorMessage = ref<string | null>(null);
  const historialErrorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string[]> | null>(null);

  function clearFeedback(): void {
    errorMessage.value = null;
    fieldErrors.value = null;
  }

  function applyRegistroToDiaria(registro: AsistenciaRegistro): void {
    habilitados.value = habilitados.value.map((item) =>
      item.voluntarioId === registro.voluntarioId
        ? {
            ...item,
            asistenciaId: registro.id,
            asistio: registro.asistio,
            estadoAsistencia: registro.estadoAsistencia,
          }
        : item
    );

    registrosFiltrados.value = registrosFiltrados.value.map((r) =>
      r.id === registro.id ? registro : r
    );
  }

  async function fetchAsistenciaDiaria(fecha?: string): Promise<boolean> {
    const targetFecha = (fecha ?? fechaSeleccionada.value).trim();
    if (targetFecha) {
      fechaSeleccionada.value = targetFecha;
    }

    loadingDiaria.value = true;
    clearFeedback();

    try {
      const data = await asistenciaService.getAsistenciaDiaria(targetFecha || undefined);
      fechaSeleccionada.value = data.fecha;
      diaSemana.value = data.diaSemana;
      esDomingo.value = data.esDomingo;
      habilitados.value = data.habilitados;
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo cargar el control diario de asistencias.';
      }
      habilitados.value = [];
      return false;
    } finally {
      loadingDiaria.value = false;
    }
  }

  async function marcarAsistenciaDiaria(
    item: AsistenciaDiariaItem,
    asistio: boolean
  ): Promise<AsistenciaRegistro | null> {
    if (savingId.value !== null) return null;

    savingId.value = item.voluntarioId;
    clearFeedback();

    try {
      let registro: AsistenciaRegistro;

      if (item.asistenciaId !== null) {
        const res = await asistenciaService.actualizarAsistencia(item.asistenciaId, {
          asistio,
        });
        registro = res.asistencia;
      } else {
        const res = await asistenciaService.registrarAsistencia({
          voluntarioId: item.voluntarioId,
          fecha: fechaSeleccionada.value,
          asistio,
        });
        registro = res.asistencia;
      }

      applyRegistroToDiaria(registro);
      return registro;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo guardar el registro de asistencia.';
      }
      return null;
    } finally {
      savingId.value = null;
    }
  }

  async function fetchAsistenciasFiltradas(
    params?: ListAsistenciasParams
  ): Promise<boolean> {
    loadingConsulta.value = true;
    consultaErrorMessage.value = null;

    try {
      const res = await asistenciaService.listAsistencias(params);
      registrosFiltrados.value = res.asistencias;
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        consultaErrorMessage.value = error.message;
      } else {
        consultaErrorMessage.value = 'No se pudo consultar los registros de asistencia.';
      }
      registrosFiltrados.value = [];
      return false;
    } finally {
      loadingConsulta.value = false;
    }
  }

  async function fetchHistorialVoluntario(
    voluntarioId: number,
    fecha?: string
  ): Promise<HistorialAsistenciaVoluntarioResponse | null> {
    loadingHistorial.value = true;
    historialErrorMessage.value = null;

    try {
      const data = await asistenciaService.getHistorialVoluntario(voluntarioId, fecha);
      historialVoluntario.value = data;
      return data;
    } catch (error) {
      if (error instanceof ApiClientError) {
        historialErrorMessage.value = error.message;
      } else {
        historialErrorMessage.value = 'No se pudo cargar el historial de asistencia.';
      }
      historialVoluntario.value = null;
      return null;
    } finally {
      loadingHistorial.value = false;
    }
  }

  return {
    fechaSeleccionada,
    diaSemana,
    esDomingo,
    habilitados,
    registrosFiltrados,
    historialVoluntario,
    loadingDiaria,
    loadingConsulta,
    loadingHistorial,
    savingId,
    errorMessage,
    consultaErrorMessage,
    historialErrorMessage,
    fieldErrors,
    clearFeedback,
    fetchAsistenciaDiaria,
    marcarAsistenciaDiaria,
    fetchAsistenciasFiltradas,
    fetchHistorialVoluntario,
  };
});