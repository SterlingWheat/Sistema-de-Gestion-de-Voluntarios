import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ApiClientError } from '../services/api';
import { reportesService } from '../services/reportes.service';
import { voluntarioService } from '../services/voluntario.service';
import type {
  CreateVoluntarioPayload,
  EstadoPeriodo,
  ListVoluntariosParams,
  ReactivarVoluntarioPayload,
  TipoVinculacion,
  UpdateVoluntarioDocumentacionPayload,
  UpdateVoluntarioEstadoPayload,
  UpdateVoluntarioPayload,
  Voluntario,
  VoluntarioDetalle,
} from '../types/voluntario';

export const useVoluntarioStore = defineStore('voluntario', () => {
  const voluntarios = ref<Voluntario[]>([]);
  const selectedVoluntario = ref<VoluntarioDetalle | null>(null);
  const loading = ref<boolean>(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string[]> | null>(null);

  const downloadingActaPeriodoId = ref<number | null>(null);
  const actaErrorMessage = ref<string | null>(null);
  const actaSuccessMessage = ref<string | null>(null);

  const searchQuery = ref<string>('');
  const filterTipoVinculacion = ref<TipoVinculacion | ''>('');
  const filterEstado = ref<EstadoPeriodo | ''>('');

  function clearFeedback(): void {
    errorMessage.value = null;
    fieldErrors.value = null;
  }

  function clearActaFeedback(): void {
    actaErrorMessage.value = null;
    actaSuccessMessage.value = null;
  }

  function resetFilters(): void {
    searchQuery.value = '';
    filterTipoVinculacion.value = '';
    filterEstado.value = '';
  }

  function syncVoluntarioInList(updated: VoluntarioDetalle): void {
    voluntarios.value = voluntarios.value.map((item) =>
      item.id === updated.id ? { ...item, ...updated } : item
    );
  }

  async function fetchVoluntarios(customParams?: ListVoluntariosParams): Promise<boolean> {
    loading.value = true;
    errorMessage.value = null;

    const params: ListVoluntariosParams = customParams ?? {
      q: searchQuery.value,
      tipoVinculacion: filterTipoVinculacion.value,
      estado: filterEstado.value,
    };

    try {
      const response = await voluntarioService.listVoluntarios(params);
      voluntarios.value = response.voluntarios;
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
      } else {
        errorMessage.value = 'No se pudo cargar la nómina de voluntarios.';
      }
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function fetchVoluntarioById(id: number): Promise<VoluntarioDetalle | null> {
    loading.value = true;
    clearFeedback();
    selectedVoluntario.value = null;

    try {
      const response = await voluntarioService.getVoluntario(id);
      selectedVoluntario.value = response.voluntario;
      return response.voluntario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
      } else {
        errorMessage.value = 'No se pudo cargar la información del voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function createVoluntario(
    payload: CreateVoluntarioPayload
  ): Promise<VoluntarioDetalle | null> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await voluntarioService.createVoluntario(payload);
      selectedVoluntario.value = response.voluntario;
      return response.voluntario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo registrar al voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateVoluntario(
    id: number,
    payload: UpdateVoluntarioPayload
  ): Promise<VoluntarioDetalle | null> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await voluntarioService.updateVoluntario(id, payload);
      selectedVoluntario.value = response.voluntario;
      syncVoluntarioInList(response.voluntario);
      return response.voluntario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo actualizar la información del voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateDocumentacion(
    id: number,
    payload: UpdateVoluntarioDocumentacionPayload
  ): Promise<VoluntarioDetalle | null> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await voluntarioService.updateDocumentacion(id, payload);
      selectedVoluntario.value = response.voluntario;
      syncVoluntarioInList(response.voluntario);
      return response.voluntario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo actualizar la documentación del voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateEstadoVoluntario(
    id: number,
    payload: UpdateVoluntarioEstadoPayload
  ): Promise<VoluntarioDetalle | null> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await voluntarioService.updateEstado(id, payload);
      selectedVoluntario.value = response.voluntario;
      syncVoluntarioInList(response.voluntario);
      return response.voluntario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo cambiar el estado del voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function reactivarVoluntario(
    id: number,
    payload: ReactivarVoluntarioPayload = {}
  ): Promise<VoluntarioDetalle | null> {
    loading.value = true;
    clearFeedback();

    try {
      const response = await voluntarioService.reactivarVoluntario(id, payload);
      selectedVoluntario.value = response.voluntario;
      syncVoluntarioInList(response.voluntario);
      return response.voluntario;
    } catch (error) {
      if (error instanceof ApiClientError) {
        errorMessage.value = error.message;
        fieldErrors.value = error.errors ?? null;
      } else {
        errorMessage.value = 'No se pudo reactivar al voluntario.';
      }
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function descargarActaPeriodo(
    periodoId: number,
    voluntarioNombre?: string,
    adminNombre?: string
  ): Promise<boolean> {
    if (downloadingActaPeriodoId.value !== null) return false;

    downloadingActaPeriodoId.value = periodoId;
    clearActaFeedback();

    try {
      const result = await reportesService.descargarActaFinalizacionPdf(
        periodoId,
        voluntarioNombre,
        adminNombre
      );
      actaSuccessMessage.value = `Acta de finalización descargada (${result.filename}).`;
      return true;
    } catch (error) {
      if (error instanceof ApiClientError) {
        actaErrorMessage.value = error.message;
      } else {
        actaErrorMessage.value = 'No se pudo generar o descargar el acta de finalización.';
      }
      return false;
    } finally {
      downloadingActaPeriodoId.value = null;
    }
  }

  return {
    voluntarios,
    selectedVoluntario,
    loading,
    errorMessage,
    fieldErrors,
    downloadingActaPeriodoId,
    actaErrorMessage,
    actaSuccessMessage,
    searchQuery,
    filterTipoVinculacion,
    filterEstado,
    clearFeedback,
    clearActaFeedback,
    resetFilters,
    fetchVoluntarios,
    fetchVoluntarioById,
    createVoluntario,
    updateVoluntario,
    updateDocumentacion,
    updateEstadoVoluntario,
    reactivarVoluntario,
    descargarActaPeriodo,
  };
});