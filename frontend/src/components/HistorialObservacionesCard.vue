<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useObservacionStore } from '../stores/observacion.store';
import type { ObservacionRegistro } from '../types/observacion';

const props = withDefaults(
  defineProps<{
    voluntarioId: number;
    voluntarioNombre?: string;
    readonly?: boolean;
  }>(),
  {
    voluntarioNombre: undefined,
    readonly: false,
  }
);

const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'edit', observacion: ObservacionRegistro): void;
  (e: 'deleted', observacion: ObservacionRegistro): void;
}>();

const observacionStore = useObservacionStore();
const localFeedback = ref<string | null>(null);
const localFeedbackType = ref<'success' | 'error'>('success');
const observacionAEliminar = ref<ObservacionRegistro | null>(null);

const historial = computed(() => observacionStore.historialVoluntario);
const observaciones = computed(() => observacionStore.observaciones);

const BOLIVIA_TIMEZONE = 'America/La_Paz';

function formatFechaHoraCreacion(raw: string): string {
  const trimmed = raw.trim();
  const normalizedIso = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const parsedDate = new Date(normalizedIso);

  if (!Number.isNaN(parsedDate.getTime())) {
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

    const parts = formatter.formatToParts(parsedDate);
    const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
      parts.find((p) => p.type === type)?.value ?? '00';

    return `${getPart('year')}-${getPart('month')}-${getPart('day')} ${getPart('hour')}:${getPart('minute')}:${getPart('second')}`;
  }

  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2}:\d{2})/);
  if (match) {
    return `${match[1]} ${match[2]}`;
  }
  return trimmed;
}

async function cargarObservaciones(): Promise<void> {
  if (!props.voluntarioId || props.voluntarioId <= 0) return;
  await observacionStore.fetchHistorialVoluntario(props.voluntarioId);
}

function handleOpenCreate(): void {
  localFeedback.value = null;
  observacionStore.clearFeedback();
  emit('create');
}

function handleOpenEdit(obs: ObservacionRegistro): void {
  localFeedback.value = null;
  observacionStore.clearFeedback();
  emit('edit', obs);
}

function openDeleteConfirmModal(obs: ObservacionRegistro): void {
  if (observacionStore.deletingId !== null) return;
  localFeedback.value = null;
  observacionStore.clearFeedback();
  observacionAEliminar.value = obs;
}

function closeDeleteConfirmModal(): void {
  if (observacionStore.deletingId !== null) return;
  observacionAEliminar.value = null;
}

async function confirmDelete(): Promise<void> {
  const target = observacionAEliminar.value;
  if (!target || observacionStore.deletingId !== null) return;

  const ok = await observacionStore.eliminarObservacion(target.id);
  if (ok) {
    observacionAEliminar.value = null;
    localFeedback.value = `Observación del ${target.fecha} eliminada correctamente.`;
    localFeedbackType.value = 'success';
    emit('deleted', target);
  } else if (observacionStore.errorMessage) {
    localFeedback.value = observacionStore.errorMessage;
    localFeedbackType.value = 'error';
  }
}

watch(
  () => props.voluntarioId,
  () => {
    localFeedback.value = null;
    observacionAEliminar.value = null;
    void cargarObservaciones();
  }
);

onMounted(() => {
  void cargarObservaciones();
});
</script>

<template>
  <section class="amandita-card observaciones-card" data-testid="historial-observaciones-card">
    <header class="observaciones-card__header">
      <div>
        <h2 class="observaciones-card__title">Historial de Observaciones</h2>
        <p class="observaciones-card__subtitle">
          Situaciones y acontecimientos documentados para
          <strong>{{ voluntarioNombre || historial?.nombreCompleto || 'este voluntario' }}</strong>.
        </p>
      </div>

      <div class="observaciones-card__header-actions">
        <span class="obs-count-pill" data-testid="observaciones-total-pill">
          Total: {{ historial?.totalObservaciones ?? observaciones.length }}
        </span>

        <button
          v-if="!readonly"
          type="button"
          class="btn-amandita-primary observaciones-card__add-btn"
          data-testid="btn-nueva-observacion"
          @click="handleOpenCreate"
        >
          + Registrar Observación
        </button>
      </div>
    </header>

    <div class="amandita-wave-divider observaciones-card__divider" aria-hidden="true"></div>

    <div
      v-if="localFeedback"
      :class="localFeedbackType === 'success' ? 'amandita-alert-success' : 'amandita-alert-error'"
      class="observaciones-card__alert"
      role="status"
      data-testid="observaciones-feedback"
    >
      {{ localFeedback }}
    </div>

    <div
      v-if="observacionStore.errorMessage && !observacionAEliminar"
      class="amandita-alert-error observaciones-card__alert"
      role="alert"
      data-testid="observaciones-error"
    >
      {{ observacionStore.errorMessage }}
    </div>

    <div v-if="observacionStore.loading" class="observaciones-empty">
      Cargando historial de observaciones...
    </div>

    <div
      v-else-if="observaciones.length === 0"
      class="observaciones-empty"
      data-testid="observaciones-empty"
    >
      No existen observaciones registradas para este voluntario.
    </div>

    <div v-else class="observaciones-table-wrap">
      <table class="observaciones-table" data-testid="observaciones-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Observación</th>
            <th>Registrado por</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="obs in observaciones"
            :key="obs.id"
            :data-testid="`observacion-row-${obs.id}`"
          >
            <td class="observaciones-table__fecha">{{ obs.fecha }}</td>
            <td class="observaciones-table__descripcion">{{ obs.descripcion }}</td>
            <td class="observaciones-table__autor">
              <span class="obs-autor-nombre">{{ obs.administradorNombre }}</span>
              <span class="obs-autor-meta">
                {{ formatFechaHoraCreacion(obs.fechaCreacion) }}
              </span>
            </td>
            <td class="observaciones-table__acciones">
              <div class="obs-actions-group">
                <button
                  type="button"
                  class="btn-obs-action btn-obs-action--edit"
                  :disabled="observacionStore.deletingId === obs.id"
                  data-testid="btn-editar-observacion"
                  @click="handleOpenEdit(obs)"
                >
                  Editar
                </button>
                <button
                  type="button"
                  class="btn-obs-action btn-obs-action--delete"
                  :disabled="observacionStore.deletingId === obs.id"
                  data-testid="btn-eliminar-observacion"
                  @click="openDeleteConfirmModal(obs)"
                >
                  {{ observacionStore.deletingId === obs.id ? 'Eliminando...' : 'Eliminar' }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="observacionAEliminar"
      class="obs-confirm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar eliminación de observación"
      data-testid="obs-delete-modal"
    >
      <div class="amandita-card obs-confirm-modal">
        <header class="obs-confirm-modal__header">
          <div>
            <span class="obs-confirm-modal__eyebrow">Confirmar acción</span>
            <h3 class="obs-confirm-modal__title">Eliminar Observación</h3>
          </div>
          <button
            type="button"
            class="obs-confirm-modal__close"
            :disabled="observacionStore.deletingId !== null"
            aria-label="Cerrar modal de confirmación"
            data-testid="obs-delete-cancel-top"
            @click="closeDeleteConfirmModal"
          >
            ×
          </button>
        </header>

        <div class="amandita-wave-divider obs-confirm-modal__divider" aria-hidden="true"></div>

        <p class="obs-confirm-modal__text">
          ¿Estás seguro de que deseas eliminar esta observación registrada el
          <strong>{{ observacionAEliminar.fecha }}</strong>? Esta acción no se puede deshacer.
        </p>

        <blockquote class="obs-confirm-modal__preview" data-testid="obs-delete-preview">
          {{ observacionAEliminar.descripcion }}
        </blockquote>

        <div
          v-if="observacionStore.errorMessage"
          class="amandita-alert-error obs-confirm-modal__alert"
          role="alert"
        >
          {{ observacionStore.errorMessage }}
        </div>

        <div class="obs-confirm-modal__actions">
          <button
            type="button"
            class="btn-amandita-secondary"
            :disabled="observacionStore.deletingId !== null"
            data-testid="obs-delete-cancel"
            @click="closeDeleteConfirmModal"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="btn-obs-confirm-delete"
            :disabled="observacionStore.deletingId !== null"
            data-testid="obs-delete-confirm"
            @click="confirmDelete"
          >
            {{ observacionStore.deletingId !== null ? 'Eliminando...' : 'Sí, eliminar' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.observaciones-card {
  padding: 1.85rem 2rem;
}

.observaciones-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.observaciones-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.observaciones-card__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.observaciones-card__header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.obs-count-pill {
  display: inline-block;
  padding: 0.28rem 0.78rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
}

.observaciones-card__add-btn {
  padding: 0.45rem 0.95rem;
  font-size: 0.85rem;
}

.observaciones-card__divider {
  margin: 1.15rem 0 1.25rem;
}

.observaciones-card__alert {
  margin-bottom: 1rem;
}

.observaciones-empty {
  padding: 1.4rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.observaciones-table-wrap {
  overflow-x: auto;
}

.observaciones-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.observaciones-table th,
.observaciones-table td {
  padding: 0.78rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: top;
}

.observaciones-table th {
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
  white-space: nowrap;
}

.observaciones-table tbody tr:hover {
  background-color: var(--bg-sage-tint);
}

.observaciones-table__fecha {
  white-space: nowrap;
  font-weight: 600;
  color: var(--text-primary);
}

.observaciones-table__descripcion {
  color: var(--text-primary);
  line-height: 1.45;
  white-space: pre-line;
  min-width: 220px;
}

.observaciones-table__autor {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.82rem;
}

.obs-autor-nombre {
  font-weight: 700;
  color: var(--text-primary);
}

.obs-autor-meta {
  color: var(--text-secondary);
  font-size: 0.78rem;
}

.obs-actions-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.btn-obs-action {
  padding: 0.32rem 0.72rem;
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
  cursor: pointer;
  transition: background-color var(--transition-fast), opacity var(--transition-fast);
}

.btn-obs-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-obs-action--edit {
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
  border: 1px solid var(--color-terracotta-accent);
}

.btn-obs-action--edit:hover:not(:disabled) {
  background-color: var(--color-peach-soft);
}

.btn-obs-action--delete {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.btn-obs-action--delete:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--status-error-bg) 78%, var(--color-terracotta-accent));
}

.obs-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background-color: rgba(43, 33, 26, 0.45);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.obs-confirm-modal {
  width: 100%;
  max-width: 480px;
  padding: 1.6rem 1.75rem;
}

.obs-confirm-modal__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.obs-confirm-modal__eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.obs-confirm-modal__title {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 1.25rem;
  color: var(--text-primary);
}

.obs-confirm-modal__close {
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  width: 2rem;
  height: 2rem;
  border-radius: var(--radius-pill);
  font-size: 1.2rem;
  line-height: 1;
  cursor: pointer;
}

.obs-confirm-modal__divider {
  margin: 1rem 0 1.15rem;
}

.obs-confirm-modal__text {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.obs-confirm-modal__preview {
  margin: 0.85rem 0 0;
  padding: 0.75rem 0.95rem;
  border-radius: var(--radius-md);
  background-color: var(--bg-peach-tint);
  border: 1px solid var(--border-subtle);
  font-size: 0.88rem;
  color: var(--text-primary);
  line-height: 1.45;
  white-space: pre-line;
}

.obs-confirm-modal__alert {
  margin-top: 0.85rem;
}

.obs-confirm-modal__actions {
  margin-top: 1.25rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-obs-confirm-delete {
  padding: 0.55rem 1.15rem;
  font-family: var(--font-sans);
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
  border-radius: var(--radius-pill);
  cursor: pointer;
  transition: background-color var(--transition-fast), opacity var(--transition-fast);
}

.btn-obs-confirm-delete:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--status-error-bg) 78%, var(--color-terracotta-accent));
}

.btn-obs-confirm-delete:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>