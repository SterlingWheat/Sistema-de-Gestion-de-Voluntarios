import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ApiClientError } from '../services/api';
import { observacionService } from '../services/observacion.service';
import type {
  ActualizarObservacionPayload,
  CrearObservacionPayload,
  HistorialObservacionesVoluntarioResponse,
  ObservacionRegistro,
} from '../types/observacion';

export const useObservacionStore = defineStore('observacion', () => {
  const historialVoluntario = ref<HistorialObservacionesVoluntarioResponse | null>(null);
  const observaciones = ref<ObservacionRegistro[]>([]);

  const loading = ref<boolean>(false);
  const submitting = ref<boolean>(false);
  const deletingId = ref<number | null>(null);

  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string[]> | null>(null);

  function clearFeedback(): void {
    errorMessage.value = null;
    fieldErrors.value = null;
  }

  function syncHistorialObservaciones(nextLista: ObservacionRegistro[]): void {
    observaciones.value = nextLista;
    if (historialVoluntario.value) {
      historialVoluntario.value = {
        ...historialVoluntario.value,
        totalObservaciones: nextLista.length,
        observaciones: nextLista,
      };
    }
  }

  async function fetchHistorialVoluntario(
    voluntarioId: number
  ): Promise<HistorialObservacionesVoluntarioResponse | null> {
    loading.value = true;
    clearFeedback();

    try {
      const data = await observacionService.getHistorialVoluntario(voluntarioId);
      historialVoluntario.value = data;
      observaciones.value = data.observaciones;
      return data;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo cargar el historial de observaciones.';
      }
      historialVoluntario.value = null;
      observaciones.value = [];
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function crearObservacion(
    payload: CrearObservacionPayload
  ): Promise<ObservacionRegistro | null> {
    submitting.value = true;
    clearFeedback();

    try {
      const response = await observacionService.crearObservacion(payload);
      const creada = response.observacion;

      if (
        !historialVoluntario.value ||
        historialVoluntario.value.voluntarioId === creada.voluntarioId
      ) {
        const actualizada = [creada, ...observaciones.value];
        if (historialVoluntario.value) {
          syncHistorialObservaciones(actualizada);
        } else {
          observaciones.value = actualizada;
        }
      }

      return creada;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo registrar la observación.';
      }
      return null;
    } finally {
      submitting.value = false;
    }
  }

  async function actualizarObservacion(
    id: number,
    payload: ActualizarObservacionPayload
  ): Promise<ObservacionRegistro | null> {
    submitting.value = true;
    clearFeedback();

    try {
      const response = await observacionService.actualizarObservacion(id, payload);
      const editada = response.observacion;

      const actualizada = observaciones.value.map((item) => (item.id === editada.id ? editada : item));
      syncHistorialObservaciones(actualizada);

      return editada;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo actualizar la observación.';
      }
      return null;
    } finally {
      submitting.value = false;
    }
  }

  async function eliminarObservacion(id: number): Promise<boolean> {
    if (deletingId.value !== null) return false;

    deletingId.value = id;
    clearFeedback();

    try {
      await observacionService.eliminarObservacion(id);
      const restante = observaciones.value.filter((item) => item.id !== id);
      syncHistorialObservaciones(restante);
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo eliminar la observación.';
      }
      return false;
    } finally {
      deletingId.value = null;
    }
  }

  return {
    historialVoluntario,
    observaciones,
    loading,
    submitting,
    deletingId,
    errorMessage,
    fieldErrors,
    clearFeedback,
    fetchHistorialVoluntario,
    crearObservacion,
    actualizarObservacion,
    eliminarObservacion,
  };
});