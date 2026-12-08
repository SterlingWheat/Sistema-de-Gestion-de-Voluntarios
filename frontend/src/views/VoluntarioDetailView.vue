<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import CambiarEstadoVoluntarioModal, {
  type CambiarEstadoModalSubmitPayload,
  type EstadoModalMode,
} from '../components/CambiarEstadoVoluntarioModal.vue';
import HistorialAsistenciaCard from '../components/HistorialAsistenciaCard.vue';
import HistorialObservacionesCard from '../components/HistorialObservacionesCard.vue';
import HorarioSemanalGrid from '../components/HorarioSemanalGrid.vue';
import ObservacionModal, {
  type ObservacionModalMode,
  type ObservacionModalSubmitPayload,
} from '../components/ObservacionModal.vue';
import VoluntarioDocumentacionCard from '../components/VoluntarioDocumentacionCard.vue';
import { useAuthStore } from '../stores/auth.store';
import { useHorarioStore } from '../stores/horario.store';
import { useObservacionStore } from '../stores/observacion.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type { HorarioDia, PeriodoHistorialHorario } from '../types/horario';
import type { ObservacionRegistro } from '../types/observacion';
import type {
  EstadoPeriodo,
  PeriodoVoluntariado,
  UpdateVoluntarioDocumentacionPayload,
  VoluntarioDetalle,
} from '../types/voluntario';

const route = useRoute();
const authStore = useAuthStore();
const voluntarioStore = useVoluntarioStore();
const horarioStore = useHorarioStore();
const observacionStore = useObservacionStore();

const voluntarioId = computed<number>(() => Number(route.params.id));
const voluntario = ref<VoluntarioDetalle | null>(null);
const diasHorarioActivo = ref<HorarioDia[]>([]);
const historialPorPeriodo = ref<PeriodoHistorialHorario[]>([]);
const loadingDetail = ref<boolean>(true);
const loadError = ref<string | null>(null);

const savingDoc = ref<boolean>(false);
const docErrorMessage = ref<string | null>(null);
const docSuccessMessage = ref<string | null>(null);

const estadoModalOpen = ref<boolean>(false);
const estadoModalMode = ref<EstadoModalMode>('estado');
const savingEstado = ref<boolean>(false);
const estadoErrorMessage = ref<string | null>(null);
const estadoSuccessMessage = ref<string | null>(null);

const observacionModalOpen = ref<boolean>(false);
const observacionModalMode = ref<ObservacionModalMode>('create');
const observacionSeleccionada = ref<ObservacionRegistro | null>(null);
const observacionModalError = ref<string | null>(null);
const observacionSuccessMessage = ref<string | null>(null);

const isReadOnly = computed<boolean>(() => {
  return (
    voluntario.value?.estadoPeriodo === 'Inactivo' ||
    voluntario.value?.estadoPeriodo === 'Finalizado'
  );
});

const readOnlyNoticeMessage = computed<string>(() => {
  if (voluntario.value?.estadoPeriodo === 'Finalizado') {
    return 'Este voluntario tiene su periodo Finalizado. La información, documentación y horarios se muestran en modo de solo lectura. Si deseas iniciar una nueva etapa, utiliza la opción «Reactivar Voluntario».';
  }
  return 'Este voluntario se encuentra actualmente en estado Inactivo. La información, documentación y horarios se muestran en modo de solo lectura; para realizar modificaciones, cámbialo nuevamente a estado Activo.';
});

function getEstadoBadgeClass(estado: EstadoPeriodo | null): string {
  if (estado === 'Activo') return 'status-pill--active';
  if (estado === 'Finalizado') return 'status-pill--finished';
  return 'status-pill--inactive';
}

function getPeriodoNumero(grupo: PeriodoHistorialHorario, index: number): number {
  const periodos = voluntario.value?.periodos ?? [];
  if (grupo.periodoId !== null && grupo.periodoId !== undefined && periodos.length > 0) {
    const foundIdx = periodos.findIndex((p) => p.id === grupo.periodoId);
    if (foundIdx !== -1) {
      return periodos.length - foundIdx;
    }
  }
  return historialPorPeriodo.value.length - index;
}

const ultimoPeriodo = computed(() => voluntario.value?.periodos[0] ?? null);

async function loadDetail(): Promise<void> {
  if (!Number.isInteger(voluntarioId.value) || voluntarioId.value <= 0) {
    loadError.value = 'Identificador de voluntario inválido.';
    loadingDetail.value = false;
    return;
  }

  loadingDetail.value = true;
  loadError.value = null;
  voluntarioStore.clearActaFeedback();

  const [detail, horarioData] = await Promise.all([
    voluntarioStore.fetchVoluntarioById(voluntarioId.value),
    horarioStore.fetchHorarioVoluntario(voluntarioId.value),
  ]);

  if (!detail) {
    loadError.value =
      voluntarioStore.errorMessage ?? 'No se pudo cargar la información del voluntario.';
    voluntario.value = null;
    diasHorarioActivo.value = [];
    historialPorPeriodo.value = [];
  } else {
    voluntario.value = detail;
    diasHorarioActivo.value = horarioData?.activos ?? [];
    historialPorPeriodo.value = horarioData?.historialPorPeriodo ?? [];
  }

  loadingDetail.value = false;
}

function openEstadoModal(mode: EstadoModalMode): void {
  estadoErrorMessage.value = null;
  estadoModalMode.value = mode;
  estadoModalOpen.value = true;
}

function closeEstadoModal(): void {
  if (savingEstado.value) return;
  estadoModalOpen.value = false;
  estadoErrorMessage.value = null;
}

async function handleEstadoModalSubmit(payload: CambiarEstadoModalSubmitPayload): Promise<void> {
  if (!voluntario.value || savingEstado.value) return;

  savingEstado.value = true;
  estadoErrorMessage.value = null;
  estadoSuccessMessage.value = null;

  if (payload.mode === 'reactivar') {
    const updated = await voluntarioStore.reactivarVoluntario(voluntario.value.id, {
      fechaIngreso: payload.fechaIngreso,
    });

    if (updated) {
      voluntario.value = updated;
      estadoModalOpen.value = false;
      estadoSuccessMessage.value =
        'Voluntario reactivado correctamente. Se inició un nuevo periodo de voluntariado.';
      const horarioData = await horarioStore.fetchHorarioVoluntario(voluntario.value.id);
      diasHorarioActivo.value = horarioData?.activos ?? [];
      historialPorPeriodo.value = horarioData?.historialPorPeriodo ?? [];
    } else {
      estadoErrorMessage.value =
        voluntarioStore.errorMessage ?? 'No se pudo reactivar al voluntario.';
    }

    savingEstado.value = false;
    return;
  }

  if (!payload.estado) {
    savingEstado.value = false;
    return;
  }

  const updated = await voluntarioStore.updateEstadoVoluntario(voluntario.value.id, {
    estado: payload.estado,
    fechaConclusion: payload.fechaConclusion ?? null,
  });

  if (updated) {
    voluntario.value = updated;
    estadoModalOpen.value = false;
    estadoSuccessMessage.value =
      payload.estado === 'Finalizado'
        ? 'Periodo de voluntariado finalizado correctamente.'
        : `Estado del voluntario actualizado a ${payload.estado}.`;
    const horarioData = await horarioStore.fetchHorarioVoluntario(voluntario.value.id);
    diasHorarioActivo.value = horarioData?.activos ?? [];
    historialPorPeriodo.value = horarioData?.historialPorPeriodo ?? [];
  } else {
    estadoErrorMessage.value =
      voluntarioStore.errorMessage ?? 'No se pudo cambiar el estado del voluntario.';
  }

  savingEstado.value = false;
}

async function handleSaveDocumentacion(
  payload: UpdateVoluntarioDocumentacionPayload
): Promise<void> {
  if (!voluntario.value || savingDoc.value || isReadOnly.value) return;

  savingDoc.value = true;
  docErrorMessage.value = null;
  docSuccessMessage.value = null;

  const updated = await voluntarioStore.updateDocumentacion(voluntario.value.id, payload);

  if (updated) {
    voluntario.value = updated;
    docSuccessMessage.value = 'Documentación del voluntario actualizada correctamente.';
  } else {
    docErrorMessage.value =
      voluntarioStore.errorMessage ?? 'No se pudo actualizar la documentación del voluntario.';
  }

  savingDoc.value = false;
}

function openCreateObservacionModal(): void {
  observacionModalError.value = null;
  observacionSuccessMessage.value = null;
  observacionSeleccionada.value = null;
  observacionModalMode.value = 'create';
  observacionModalOpen.value = true;
}

function openEditObservacionModal(obs: ObservacionRegistro): void {
  observacionModalError.value = null;
  observacionSuccessMessage.value = null;
  observacionSeleccionada.value = obs;
  observacionModalMode.value = 'edit';
  observacionModalOpen.value = true;
}

function closeObservacionModal(): void {
  if (observacionStore.submitting) return;
  observacionModalOpen.value = false;
  observacionSeleccionada.value = null;
  observacionModalError.value = null;
}

async function handleObservacionModalSubmit(
  payload: ObservacionModalSubmitPayload
): Promise<void> {
  if (!voluntario.value || observacionStore.submitting) return;

  observacionModalError.value = null;
  observacionSuccessMessage.value = null;

  if (payload.mode === 'edit' && payload.observacionId) {
    const updated = await observacionStore.actualizarObservacion(payload.observacionId, {
      fecha: payload.fecha,
      descripcion: payload.descripcion,
    });

    if (updated) {
      observacionModalOpen.value = false;
      observacionSeleccionada.value = null;
      observacionSuccessMessage.value = 'Observación actualizada correctamente.';
      await observacionStore.fetchHistorialVoluntario(voluntario.value.id);
    } else {
      observacionModalError.value =
        observacionStore.errorMessage ?? 'No se pudo actualizar la observación.';
    }
    return;
  }

  const created = await observacionStore.crearObservacion({
    voluntarioId: voluntario.value.id,
    fecha: payload.fecha,
    descripcion: payload.descripcion,
  });

  if (created) {
    observacionModalOpen.value = false;
    observacionSeleccionada.value = null;
    observacionSuccessMessage.value = 'Observación registrada correctamente.';
    await observacionStore.fetchHistorialVoluntario(voluntario.value.id);
  } else {
    observacionModalError.value =
      observacionStore.errorMessage ?? 'No se pudo registrar la observación.';
  }
}

function handleObservacionDeleted(): void {
  observacionSuccessMessage.value = null;
}

async function handleDescargarActaPeriodo(periodo: PeriodoVoluntariado): Promise<void> {
  if (!voluntario.value || periodo.estado !== 'Finalizado') return;
  const adminNombre = authStore.admin?.nombreCompleto;
  await voluntarioStore.descargarActaPeriodo(
    periodo.id,
    voluntario.value.nombreCompleto,
    adminNombre
  );
}

onMounted(() => {
  void loadDetail();
});
</script>

<template>
  <div class="detail-page amandita-backdrop">
    <main class="detail-main">
      <div class="detail-nav-actions">
        <RouterLink to="/voluntarios" class="btn-amandita-secondary">
          ← Volver al Listado
        </RouterLink>
        <div class="detail-nav-actions__right">
          <button
            v-if="voluntario && voluntario.estadoPeriodo !== 'Finalizado'"
            type="button"
            class="btn-amandita-secondary"
            data-testid="detail-cambiar-estado-btn"
            @click="openEstadoModal('estado')"
          >
            Cambiar Estado
          </button>
          <button
            v-if="voluntario && voluntario.estadoPeriodo === 'Finalizado'"
            type="button"
            class="btn-amandita-primary"
            data-testid="detail-reactivar-btn"
            @click="openEstadoModal('reactivar')"
          >
            Reactivar Voluntario
          </button>
          <RouterLink
            v-if="voluntario && !isReadOnly"
            :to="`/voluntarios/${voluntario.id}/horarios`"
            class="btn-amandita-secondary"
            data-testid="detail-horarios-link"
          >
            Gestionar Horario
          </RouterLink>
          <RouterLink
            v-if="voluntario && !isReadOnly"
            :to="`/voluntarios/${voluntario.id}/editar`"
            class="btn-amandita-primary"
            data-testid="detail-edit-link"
          >
            Editar Información
          </RouterLink>
        </div>
      </div>

      <div
        v-if="estadoSuccessMessage"
        class="amandita-alert-success"
        role="status"
        data-testid="estado-success-alert"
      >
        {{ estadoSuccessMessage }}
      </div>

      <div
        v-if="observacionSuccessMessage"
        class="amandita-alert-success"
        role="status"
        data-testid="observacion-success-alert"
      >
        {{ observacionSuccessMessage }}
      </div>

      <div
        v-if="!loadingDetail && !loadError && voluntario && isReadOnly"
        class="readonly-notice"
        role="note"
        data-testid="detail-readonly-notice"
      >
        <span class="readonly-notice__badge">Modo Solo Lectura</span>
        <p class="readonly-notice__text">{{ readOnlyNoticeMessage }}</p>
      </div>

      <div v-if="loadingDetail" class="amandita-card detail-loading">
        Cargando ficha del voluntario desde Neon DB...
      </div>

      <div v-else-if="loadError" class="amandita-alert-error" role="alert">
        {{ loadError }}
      </div>

      <template v-else-if="voluntario">
        <section class="amandita-card detail-card">
          <header class="detail-card__header">
            <div>
              <span class="detail-card__eyebrow">{{ voluntario.tipoVinculacion }}</span>
              <h1 class="detail-card__name" data-testid="detail-nombre">
                {{ voluntario.nombreCompleto }}
              </h1>
            </div>

            <span
              class="status-pill"
              :class="getEstadoBadgeClass(voluntario.estadoPeriodo)"
              data-testid="detail-estado"
            >
              {{ voluntario.estadoPeriodo ?? 'Sin periodo' }}
            </span>
          </header>

          <div class="amandita-wave-divider detail-card__divider" aria-hidden="true"></div>

          <dl class="detail-grid">
            <div class="detail-item">
              <dt class="detail-item__label">Carnet de identidad</dt>
              <dd class="detail-item__value">
                <code>{{ voluntario.carnetIdentidad }}</code>
              </dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Número de celular</dt>
              <dd class="detail-item__value">{{ voluntario.celular }}</dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Universidad o instituto</dt>
              <dd class="detail-item__value">{{ voluntario.institucion }}</dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Carrera</dt>
              <dd class="detail-item__value">{{ voluntario.carrera }}</dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Fecha de ingreso</dt>
              <dd class="detail-item__value">{{ voluntario.fechaIngreso ?? '—' }}</dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Fecha de conclusión</dt>
              <dd class="detail-item__value">
                {{ voluntario.fechaConclusion ?? 'En curso / No registrada' }}
              </dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Copia de carnet de identidad</dt>
              <dd class="detail-item__value">
                {{ voluntario.entregoCertificadoNacimiento ? 'Entregado' : 'Pendiente' }}
              </dd>
            </div>

            <div class="detail-item">
              <dt class="detail-item__label">Código de conducta</dt>
              <dd class="detail-item__value">
                {{ voluntario.firmoCodigoConducta ? 'Firmado' : 'Pendiente' }}
              </dd>
            </div>
          </dl>
        </section>

        <!-- Bloque 1 independiente: Horario Semanal Asignado -->
        <section class="amandita-card detail-card" data-testid="detail-horario-section">
          <div class="detail-horario-header">
            <div>
              <h2 class="detail-periodos__title">Horario Semanal Asignado</h2>
              <p class="detail-horario-subtitle">
                Jornada vigente de lunes a sábado para este voluntario o pasante.
              </p>
            </div>
            <RouterLink
              v-if="!isReadOnly"
              :to="`/voluntarios/${voluntario.id}/horarios`"
              class="btn-amandita-secondary"
              data-testid="detail-modificar-horario-link"
            >
              Modificar Horario e Historial
            </RouterLink>
          </div>

          <HorarioSemanalGrid
            mode="individual"
            :dias-activos="diasHorarioActivo"
            empty-message="Aún no se han asignado días de jornada a este voluntario."
          />
        </section>

        <!-- Bloque 2 independiente: Historial de Horarios por Periodo -->
        <section class="amandita-card detail-card" data-testid="detail-horario-historial">
          <div class="detail-horario-header">
            <div>
              <h2 class="detail-periodos__title">Historial de Horarios por Periodo</h2>
              <p class="detail-horario-subtitle">
                Versiones de horario registradas y agrupadas por cada periodo de voluntariado.
              </p>
            </div>
          </div>

          <div v-if="historialPorPeriodo.length === 0" class="detail-empty">
            No existen registros históricos de horarios para este voluntario.
          </div>

          <div v-else class="detail-horario-periodos-list">
            <article
              v-for="(grupo, gIdx) in historialPorPeriodo"
              :key="`detail-periodo-${grupo.periodoId ?? gIdx}`"
              class="periodo-segment-card"
              :data-testid="`detail-periodo-grupo-${grupo.periodoId ?? gIdx}`"
            >
              <header class="periodo-segment-card__header">
                <div class="periodo-segment-card__title-group">
                  <span class="periodo-segment-card__chip">
                    Periodo {{ getPeriodoNumero(grupo, gIdx) }}
                  </span>
                  <h3 class="periodo-segment-card__title">
                    {{ voluntario.nombreCompleto }}
                  </h3>
                </div>

                <span
                  v-if="grupo.estado"
                  class="status-pill"
                  :class="getEstadoBadgeClass(grupo.estado as EstadoPeriodo)"
                >
                  {{ grupo.estado }}
                </span>
              </header>

              <div class="periodo-segment-card__dates">
                <span><strong>Fecha de ingreso:</strong> {{ grupo.fechaIngreso ?? 'No registrada' }}</span>
                <span class="periodo-segment-card__sep">•</span>
                <span>
                  <strong>Fecha de conclusión:</strong> {{ grupo.fechaConclusion ?? 'En curso' }}
                </span>
              </div>

              <div class="detail-horario-versiones">
                <div
                  v-for="ver in grupo.versionesHorario"
                  :key="`${grupo.periodoId ?? gIdx}-v-${ver.version}`"
                  class="detail-horario-version-item"
                  :data-testid="`detail-horario-version-${ver.version}`"
                >
                  <p class="detail-horario-version-item__dates">
                    <strong>{{ ver.etiqueta }}</strong> —
                    <span>Fecha de inicio: {{ ver.fechaDesde }}</span>
                    <template v-if="ver.fechaHasta">
                      <span> | Fecha de finalización: {{ ver.fechaHasta }}</span>
                    </template>
                    <template v-else>
                      <span> | Vigente</span>
                    </template>
                  </p>
                  <HorarioSemanalGrid
                    mode="individual"
                    :row-title="ver.etiqueta"
                    :dias-activos="ver.dias"
                  />
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- Módulo 6: Historial de Asistencia del Voluntario -->
        <HistorialAsistenciaCard
          :voluntario-id="voluntario.id"
          :voluntario-nombre="voluntario.nombreCompleto"
        />

        <!-- Módulo 7: Historial de Observaciones del Voluntario -->
        <HistorialObservacionesCard
          :voluntario-id="voluntario.id"
          :voluntario-nombre="voluntario.nombreCompleto"
          @create="openCreateObservacionModal"
          @edit="openEditObservacionModal"
          @deleted="handleObservacionDeleted"
        />

        <VoluntarioDocumentacionCard
          :copia-carnet-entregada="voluntario.entregoCertificadoNacimiento"
          :codigo-conducta-firmado="voluntario.firmoCodigoConducta"
          :readonly="isReadOnly"
          :saving="savingDoc"
          :error-message="docErrorMessage"
          :success-message="docSuccessMessage"
          @save="handleSaveDocumentacion"
        />

        <section class="amandita-card detail-card" data-testid="detail-periodos-section">
          <div class="detail-periodos__header">
            <div>
              <h2 class="detail-periodos__title">Historial de Periodos de Voluntariado</h2>
              <p class="detail-horario-subtitle">
                Cada periodo finalizado permite generar y descargar su acta individual en formato PDF.
              </p>
            </div>
          </div>

          <div
            v-if="voluntarioStore.actaSuccessMessage"
            class="amandita-alert-success detail-periodos__alert"
            role="status"
            data-testid="acta-success-alert"
          >
            {{ voluntarioStore.actaSuccessMessage }}
          </div>

          <div
            v-if="voluntarioStore.actaErrorMessage"
            class="amandita-alert-error detail-periodos__alert"
            role="alert"
            data-testid="acta-error-alert"
          >
            {{ voluntarioStore.actaErrorMessage }}
          </div>

          <div v-if="voluntario.periodos.length === 0" class="detail-empty">
            No existen periodos registrados para este voluntario.
          </div>

          <div v-else class="detail-table-wrap">
            <table class="detail-table" data-testid="detail-periodos-table">
              <thead>
                <tr>
                  <th>Periodo</th>
                  <th>Fecha de Ingreso</th>
                  <th>Fecha de Conclusión</th>
                  <th>Estado</th>
                  <th>Acta de Finalización</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(periodo, index) in voluntario.periodos"
                  :key="periodo.id"
                  :data-testid="`detail-periodo-row-${periodo.id}`"
                >
                  <td>{{ voluntario.periodos.length - index }}</td>
                  <td>{{ periodo.fechaIngreso }}</td>
                  <td>{{ periodo.fechaConclusion ?? '—' }}</td>
                  <td>
                    <span class="status-pill" :class="getEstadoBadgeClass(periodo.estado)">
                      {{ periodo.estado }}
                    </span>
                  </td>
                  <td>
                    <button
                      v-if="periodo.estado === 'Finalizado'"
                      type="button"
                      class="btn-acta-download"
                      :disabled="voluntarioStore.downloadingActaPeriodoId !== null"
                      :data-testid="`btn-descargar-acta-${periodo.id}`"
                      @click="handleDescargarActaPeriodo(periodo)"
                    >
                      {{
                        voluntarioStore.downloadingActaPeriodoId === periodo.id
                          ? 'Generando PDF...'
                          : 'Descargar Acta (PDF)'
                      }}
                    </button>
                    <span
                      v-else
                      class="acta-unavailable-text"
                      :data-testid="`acta-no-disponible-${periodo.id}`"
                    >
                      Disponible al finalizar
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <CambiarEstadoVoluntarioModal
          :open="estadoModalOpen"
          :mode="estadoModalMode"
          :voluntario-nombre="voluntario.nombreCompleto"
          :estado-actual="voluntario.estadoPeriodo"
          :fecha-ingreso-actual="voluntario.fechaIngreso"
          :fecha-conclusion-anterior="ultimoPeriodo?.fechaConclusion ?? voluntario.fechaConclusion"
          :submitting="savingEstado"
          :error-message="estadoErrorMessage"
          @close="closeEstadoModal"
          @submit="handleEstadoModalSubmit"
        />

        <ObservacionModal
          :open="observacionModalOpen"
          :mode="observacionModalMode"
          :voluntario-nombre="voluntario.nombreCompleto"
          :observacion="observacionSeleccionada"
          :submitting="observacionStore.submitting"
          :error-message="observacionModalError"
          @close="closeObservacionModal"
          @submit="handleObservacionModalSubmit"
        />
      </template>
    </main>
  </div>
</template>

<style scoped>
.detail-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.detail-main {
  max-width: 820px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.detail-nav-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.detail-nav-actions__right {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.readonly-notice {
  padding: 1rem 1.25rem;
  border-radius: var(--radius-md);
  background-color: var(--bg-peach-tint);
  border: 1px solid var(--color-terracotta-accent);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.readonly-notice__badge {
  align-self: flex-start;
  padding: 0.18rem 0.65rem;
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-primary);
  background-color: var(--color-peach-soft);
  border-radius: var(--radius-pill);
}

.readonly-notice__text {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-primary);
  line-height: 1.45;
}

.detail-horario-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.detail-horario-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.detail-horario-periodos-list {
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}

.periodo-segment-card {
  padding: 1.15rem 1.25rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  border-left: 4px solid var(--color-sage-deep);
  background-color: var(--bg-sage-tint);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.periodo-segment-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
}

.periodo-segment-card__title-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.periodo-segment-card__chip {
  display: inline-block;
  padding: 0.2rem 0.65rem;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
}

.periodo-segment-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.02rem;
  color: var(--text-primary);
}

.periodo-segment-card__dates {
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  font-size: 0.84rem;
  color: var(--text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.periodo-segment-card__sep {
  color: var(--text-muted);
}

.detail-horario-versiones {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.detail-horario-version-item {
  padding: 0.85rem 1rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--bg-surface-elevated);
}

.detail-horario-version-item__dates {
  margin: 0 0 0.65rem;
  font-size: 0.84rem;
  color: var(--text-secondary);
}

.detail-card {
  padding: 1.85rem 2rem;
}

.detail-loading,
.detail-empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
}

.detail-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.detail-card__eyebrow {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.detail-card__name {
  margin: 0.25rem 0 0;
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--text-primary);
}

.detail-card__divider {
  margin: 1.25rem 0 1.5rem;
}

.detail-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.1rem 1.5rem;
}

.detail-item {
  padding: 0.75rem 0.95rem;
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.detail-item__label {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detail-item__value {
  margin: 0.3rem 0 0;
  font-size: 0.96rem;
  font-weight: 600;
  color: var(--text-primary);
}

.detail-periodos__header {
  margin-bottom: 1rem;
}

.detail-periodos__title {
  margin: 0 0 0.25rem;
  font-family: var(--font-display);
  font-size: 1.2rem;
}

.detail-periodos__alert {
  margin-bottom: 1rem;
}

.detail-table-wrap {
  overflow-x: auto;
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.detail-table th,
.detail-table td {
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.detail-table th {
  font-weight: 700;
  background-color: var(--bg-peach-tint);
}

.btn-acta-download {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.36rem 0.85rem;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--transition-fast), opacity var(--transition-fast);
}

.btn-acta-download:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--color-sage-soft) 80%, var(--color-sage-deep));
}

.btn-acta-download:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.acta-unavailable-text {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.status-pill {
  display: inline-block;
  padding: 0.24rem 0.72rem;
  font-size: 0.8rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.status-pill--active {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.status-pill--inactive {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.status-pill--finished {
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
}

@media (max-width: 600px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }

  .detail-card {
    padding: 1.4rem 1.2rem;
  }
}
</style>