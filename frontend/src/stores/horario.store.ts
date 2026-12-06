import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ApiClientError } from '../services/api';
import { horarioService } from '../services/horario.service';
import type {
  HorarioGeneralItem,
  UpdateHorarioPayload,
  VoluntarioHorarioIndividual,
} from '../types/horario';

export const useHorarioStore = defineStore('horario', () => {
  const horariosGeneral = ref<HorarioGeneralItem[]>([]);
  const horarioIndividual = ref<VoluntarioHorarioIndividual | null>(null);
  const loading = ref<boolean>(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string[]> | null>(null);

  function clearFeedback(): void {
    errorMessage.value = null;
    fieldErrors.value = null;
  }

  async function fetchHorariosGeneral(): Promise<boolean> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await horarioService.getHorariosGeneral();
      horariosGeneral.value = response.horarios;
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo cargar la vista general de horarios.';
      }
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function fetchHorarioVoluntario(
    voluntarioId: number
  ): Promise<VoluntarioHorarioIndividual | null> {
    loading.value = true;
    clearFeedback();
    horarioIndividual.value = null;

    try {
      const response = await horarioService.getHorarioVoluntario(voluntarioId);
      horarioIndividual.value = response.horario;
      return response.horario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo cargar el horario del voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateHorarioVoluntario(
    voluntarioId: number,
    payload: UpdateHorarioPayload
  ): Promise<VoluntarioHorarioIndividual | null> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await horarioService.updateHorarioVoluntario(voluntarioId, payload);
      horarioIndividual.value = response.horario;
      return response.horario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo actualizar el horario del voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  return {
    horariosGeneral,
    horarioIndividual,
    loading,
    errorMessage,
    fieldErrors,
    clearFeedback,
    fetchHorariosGeneral,
    fetchHorarioVoluntario,
    updateHorarioVoluntario,
  };
});