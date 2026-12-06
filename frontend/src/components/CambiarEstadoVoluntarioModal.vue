<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import type { EstadoPeriodo } from '../types/voluntario';

export type EstadoModalMode = 'estado' | 'reactivar';

export interface CambiarEstadoModalSubmitPayload {
  mode: EstadoModalMode;
  estado?: EstadoPeriodo;
  fechaConclusion?: string | null;
  fechaIngreso?: string;
}

const props = withDefaults(
  defineProps<{
    open: boolean;
    mode: EstadoModalMode;
    voluntarioNombre: string;
    estadoActual: EstadoPeriodo | null;
    fechaIngresoActual?: string | null;
    fechaConclusionAnterior?: string | null;
    submitting?: boolean;
    errorMessage?: string | null;
  }>(),
  {
    fechaIngresoActual: null,
    fechaConclusionAnterior: null,
    submitting: false,
    errorMessage: null,
  }
);

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'submit', payload: CambiarEstadoModalSubmitPayload): void;
}>();

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const formState = reactive<{
  estado: 'Activo' | 'Inactivo' | 'Finalizado';
  fechaConclusion: string;
  fechaIngreso: string;
}>({
  estado: 'Inactivo',
  fechaConclusion: getTodayIsoDate(),
  fechaIngreso: getTodayIsoDate(),
});

const availableStatusOptions = computed<Array<'Activo' | 'Inactivo' | 'Finalizado'>>(() => {
  if (props.estadoActual === 'Activo') {
    return ['Inactivo', 'Finalizado'];
  }
  if (props.estadoActual === 'Inactivo') {
    return ['Activo', 'Finalizado'];
  }
  return ['Inactivo', 'Finalizado'];
});

watch(
  () => [props.open, props.mode, props.estadoActual] as const,
  ([isOpen]) => {
    if (!isOpen) return;

    const today = getTodayIsoDate();
    formState.fechaConclusion = today;
    formState.fechaIngreso =
      props.fechaConclusionAnterior && today < props.fechaConclusionAnterior
        ? props.fechaConclusionAnterior
        : today;

    if (props.mode === 'estado') {
      const options = availableStatusOptions.value;
      formState.estado = options[0] ?? 'Inactivo';
    }
  },
  { immediate: true }
);

const fechaConclusionInvalid = computed<boolean>(() => {
  if (props.mode !== 'estado' || formState.estado !== 'Finalizado') return false;
  if (!formState.fechaConclusion.trim()) return true;
  if (props.fechaIngresoActual && formState.fechaConclusion < props.fechaIngresoActual) {
    return true;
  }
  return false;
});

const fechaIngresoInvalid = computed<boolean>(() => {
  if (props.mode !== 'reactivar') return false;
  if (!formState.fechaIngreso.trim()) return true;
  if (props.fechaConclusionAnterior && formState.fechaIngreso < props.fechaConclusionAnterior) {
    return true;
  }
  return false;
});

const canSubmit = computed<boolean>(() => {
  if (props.submitting) return false;
  if (props.mode === 'reactivar') {
    return !fechaIngresoInvalid.value;
  }
  return !fechaConclusionInvalid.value;
});

function handleClose(): void {
  if (props.submitting) return;
  emit('close');
}

function handleSubmit(): void {
  if (!canSubmit.value) return;

  if (props.mode === 'reactivar') {
    emit('submit', {
      mode: 'reactivar',
      fechaIngreso: formState.fechaIngreso.trim(),
    });
    return;
  }

  emit('submit', {
    mode: 'estado',
    estado: formState.estado,
    fechaConclusion:
      formState.estado === 'Finalizado' ? formState.fechaConclusion.trim() : null,
  });
}
</script>

<template>
  <div
    v-if="open"
    class="estado-modal-backdrop"
    role="dialog"
    aria-modal="true"
    :aria-label="
      mode === 'reactivar'
        ? 'Reactivar voluntario y crear nuevo periodo'
        : 'Cambiar estado de voluntario'
    "
    data-testid="cambiar-estado-modal"
  >
    <div class="amandita-card estado-modal">
      <header class="estado-modal__header">
        <div>
          <span class="estado-modal__eyebrow">Ciclo de Voluntariado</span>
          <h2 class="estado-modal__title" data-testid="estado-modal-title">
            {{
              mode === 'reactivar'
                ? 'Reactivar Voluntario'
                : 'Cambiar Estado del Voluntario'
            }}
          </h2>
          <p class="estado-modal__subtitle">
            Voluntario: <strong>{{ voluntarioNombre }}</strong>
            <span v-if="estadoActual"> (Estado actual: {{ estadoActual }})</span>
          </p>
        </div>
        <button
          type="button"
          class="estado-modal__close"
          :disabled="submitting"
          aria-label="Cerrar modal"
          data-testid="estado-modal-close"
          @click="handleClose"
        >
          ×
        </button>
      </header>

      <div class="amandita-wave-divider estado-modal__divider" aria-hidden="true"></div>

      <div
        v-if="errorMessage"
        class="amandita-alert-error estado-modal__alert"
        role="alert"
        data-testid="estado-modal-error"
      >
        {{ errorMessage }}
      </div>

      <form class="estado-modal__form" @submit.prevent="handleSubmit">
        <template v-if="mode === 'estado'">
          <div class="estado-modal__field">
            <label for="nuevoEstadoSelect" class="amandita-label">Nuevo estado *</label>
            <select
              id="nuevoEstadoSelect"
              v-model="formState.estado"
              class="amandita-input"
              :disabled="submitting"
              data-testid="estado-modal-select"
            >
              <option
                v-for="option in availableStatusOptions"
                :key="option"
                :value="option"
              >
                {{ option }}
              </option>
            </select>
          </div>

          <p v-if="formState.estado === 'Inactivo'" class="estado-modal__hint">
            El voluntario pasará a <strong>Inactivo</strong> conservando su periodo vigente sin
            cerrarlo ni registrar fecha de conclusión.
          </p>

          <p v-if="formState.estado === 'Activo'" class="estado-modal__hint">
            El voluntario volverá a <strong>Activo</strong> dentro de su periodo de voluntariado
            vigente.
          </p>

          <div v-if="formState.estado === 'Finalizado'" class="estado-modal__field">
            <label for="fechaConclusionInput" class="amandita-label">
              Fecha de conclusión *
            </label>
            <input
              id="fechaConclusionInput"
              v-model="formState.fechaConclusion"
              type="date"
              class="amandita-input"
              :disabled="submitting"
              required
              data-testid="estado-modal-fecha-conclusion"
            />
            <small
              v-if="fechaConclusionInvalid"
              class="estado-modal__error"
              data-testid="estado-modal-fecha-error"
            >
              Indica una fecha de conclusión válida (no anterior a la fecha de ingreso).
            </small>
            <small v-else class="estado-modal__hint">
              Al finalizar el periodo se registrará su fecha de conclusión y se cerrarán los
              horarios vigentes.
            </small>
          </div>
        </template>

        <template v-else>
          <p class="estado-modal__hint">
            Se creará un <strong>nuevo periodo de voluntariado</strong> en estado
            <strong>Activo</strong> conservando la información histórica y la fecha de
            conclusión anterior
            <span v-if="fechaConclusionAnterior"> ({{ fechaConclusionAnterior }})</span>.
          </p>

          <div class="estado-modal__field">
            <label for="nuevaFechaIngresoInput" class="amandita-label">
              Nueva fecha de ingreso *
            </label>
            <input
              id="nuevaFechaIngresoInput"
              v-model="formState.fechaIngreso"
              type="date"
              class="amandita-input"
              :disabled="submitting"
              required
              data-testid="estado-modal-fecha-ingreso"
            />
            <small
              v-if="fechaIngresoInvalid"
              class="estado-modal__error"
              data-testid="estado-modal-fecha-error"
            >
              La nueva fecha de ingreso es obligatoria y no puede ser anterior a la fecha de
              conclusión del periodo anterior.
            </small>
          </div>
        </template>

        <div class="estado-modal__actions">
          <button
            type="button"
            class="btn-amandita-secondary"
            :disabled="submitting"
            data-testid="estado-modal-cancel"
            @click="handleClose"
          >
            Cancelar
          </button>
          <button
            type="submit"
            class="btn-amandita-primary"
            :disabled="!canSubmit"
            data-testid="estado-modal-confirm"
          >
            {{
              submitting
                ? 'Guardando...'
                : mode === 'reactivar'
                  ? 'Confirmar Reactivación'
                  : 'Confirmar Cambio'
            }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.estado-modal-backdrop {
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

.estado-modal {
  width: 100%;
  max-width: 520px;
  padding: 1.75rem 1.85rem;
}

.estado-modal__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.estado-modal__eyebrow {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.estado-modal__title {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 1.3rem;
  color: var(--text-primary);
}

.estado-modal__subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.estado-modal__close {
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

.estado-modal__divider {
  margin: 1.1rem 0 1.25rem;
}

.estado-modal__alert {
  margin-bottom: 1rem;
}

.estado-modal__form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.estado-modal__field {
  display: flex;
  flex-direction: column;
}

.estado-modal__hint {
  margin: 0.35rem 0 0;
  font-size: 0.85rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.estado-modal__error {
  margin-top: 0.3rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--status-error-text);
}

.estado-modal__actions {
  margin-top: 0.5rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}
</style>