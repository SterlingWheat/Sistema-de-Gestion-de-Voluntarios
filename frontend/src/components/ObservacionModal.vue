<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import type { ObservacionRegistro } from '../types/observacion';

export type ObservacionModalMode = 'create' | 'edit';

export interface ObservacionModalSubmitPayload {
  mode: ObservacionModalMode;
  observacionId?: number;
  fecha: string;
  descripcion: string;
}

const props = withDefaults(
  defineProps<{
    open: boolean;
    mode: ObservacionModalMode;
    voluntarioNombre: string;
    observacion?: ObservacionRegistro | null;
    submitting?: boolean;
    errorMessage?: string | null;
  }>(),
  {
    observacion: null,
    submitting: false,
    errorMessage: null,
  }
);

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'submit', payload: ObservacionModalSubmitPayload): void;
}>();

const BOLIVIA_TIMEZONE = 'America/La_Paz';

function getTodayIsoDate(date: Date = new Date()): string {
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

const form = reactive<{
  fecha: string;
  descripcion: string;
}>({
  fecha: getTodayIsoDate(),
  descripcion: '',
});

watch(
  () => [props.open, props.mode, props.observacion] as const,
  ([isOpen]) => {
    if (!isOpen) return;

    if (props.mode === 'edit' && props.observacion) {
      form.fecha = props.observacion.fecha;
      form.descripcion = props.observacion.descripcion;
    } else {
      form.fecha = getTodayIsoDate();
      form.descripcion = '';
    }
  },
  { immediate: true }
);

const descripcionTrimmed = computed<string>(() => form.descripcion.trim());

const canSubmit = computed<boolean>(() => {
  if (props.submitting) return false;
  return (
    form.fecha.trim().length > 0 &&
    descripcionTrimmed.value.length > 0 &&
    descripcionTrimmed.value.length <= 500
  );
});

function handleClose(): void {
  if (props.submitting) return;
  emit('close');
}

function handleSubmit(): void {
  if (!canSubmit.value) return;

  emit('submit', {
    mode: props.mode,
    observacionId: props.mode === 'edit' ? props.observacion?.id : undefined,
    fecha: form.fecha.trim(),
    descripcion: descripcionTrimmed.value,
  });
}
</script>

<template>
  <div
    v-if="open"
    class="obs-modal-backdrop"
    role="dialog"
    aria-modal="true"
    :aria-label="mode === 'edit' ? 'Editar observación' : 'Registrar observación'"
    data-testid="observacion-modal"
  >
    <div class="amandita-card obs-modal">
      <header class="obs-modal__header">
        <div>
          <span class="obs-modal__eyebrow">Módulo 7 · Seguimiento Individual</span>
          <h2 class="obs-modal__title" data-testid="observacion-modal-title">
            {{ mode === 'edit' ? 'Editar Observación' : 'Registrar Observación' }}
          </h2>
          <p class="obs-modal__subtitle">
            Voluntario: <strong>{{ voluntarioNombre }}</strong>
          </p>
        </div>

        <button
          type="button"
          class="obs-modal__close"
          :disabled="submitting"
          aria-label="Cerrar modal"
          data-testid="observacion-modal-close"
          @click="handleClose"
        >
          ×
        </button>
      </header>

      <div class="amandita-wave-divider obs-modal__divider" aria-hidden="true"></div>

      <div
        v-if="errorMessage"
        class="amandita-alert-error obs-modal__alert"
        role="alert"
        data-testid="observacion-modal-error"
      >
        {{ errorMessage }}
      </div>

      <form class="obs-modal__form" @submit.prevent="handleSubmit">
        <div class="obs-modal__field">
          <label for="observacionFechaInput" class="amandita-label">
            Fecha de observación *
          </label>
          <input
            id="observacionFechaInput"
            v-model="form.fecha"
            type="date"
            class="amandita-input"
            :disabled="submitting"
            required
            data-testid="observacion-modal-fecha"
          />
        </div>

        <div class="obs-modal__field">
          <label for="observacionDescripcionInput" class="amandita-label">
            Descripción o detalle *
          </label>
          <textarea
            id="observacionDescripcionInput"
            v-model="form.descripcion"
            rows="4"
            maxlength="500"
            class="amandita-input obs-modal__textarea"
            placeholder="Describe la situación o acontecimiento relacionado con el voluntario..."
            :disabled="submitting"
            required
            data-testid="observacion-modal-descripcion"
          ></textarea>
          <small class="obs-modal__hint">
            {{ descripcionTrimmed.length }}/500 caracteres. La fecha de creación y el
            administrador se registran automáticamente.
          </small>
        </div>

        <div class="obs-modal__actions">
          <button
            type="button"
            class="btn-amandita-secondary"
            :disabled="submitting"
            data-testid="observacion-modal-cancel"
            @click="handleClose"
          >
            Cancelar
          </button>

          <button
            type="submit"
            class="btn-amandita-primary"
            :disabled="!canSubmit"
            data-testid="observacion-modal-submit"
          >
            {{
              submitting
                ? 'Guardando...'
                : mode === 'edit'
                  ? 'Guardar Cambios'
                  : 'Guardar Observación'
            }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.obs-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  background-color: rgba(43, 33, 26, 0.45);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.obs-modal {
  width: 100%;
  max-width: 540px;
  padding: 1.75rem 1.85rem;
}

.obs-modal__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.obs-modal__eyebrow {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.obs-modal__title {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 1.3rem;
  color: var(--text-primary);
}

.obs-modal__subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.obs-modal__close {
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

.obs-modal__divider {
  margin: 1.1rem 0 1.25rem;
}

.obs-modal__alert {
  margin-bottom: 1rem;
}

.obs-modal__form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.obs-modal__field {
  display: flex;
  flex-direction: column;
}

.obs-modal__textarea {
  resize: vertical;
  min-height: 96px;
}

.obs-modal__hint {
  margin-top: 0.35rem;
  font-size: 0.8rem;
  color: var(--text-secondary);
  line-height: 1.4;
}

.obs-modal__actions {
  margin-top: 0.4rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}
</style>