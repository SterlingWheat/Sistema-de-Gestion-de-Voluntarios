<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { UpdateVoluntarioDocumentacionPayload } from '../types/voluntario';

const props = withDefaults(
  defineProps<{
    copiaCarnetEntregada: boolean;
    codigoConductaFirmado: boolean;
    readonly?: boolean;
    saving?: boolean;
    errorMessage?: string | null;
    successMessage?: string | null;
  }>(),
  {
    readonly: false,
    saving: false,
    errorMessage: null,
    successMessage: null,
  }
);

const emit = defineEmits<{
  (e: 'save', payload: UpdateVoluntarioDocumentacionPayload): void;
}>();

const localCopiaCarnet = ref<boolean>(props.copiaCarnetEntregada);
const localCodigoConducta = ref<boolean>(props.codigoConductaFirmado);

watch(
  () => [props.copiaCarnetEntregada, props.codigoConductaFirmado] as const,
  ([nextCopia, nextCodigo]) => {
    localCopiaCarnet.value = nextCopia;
    localCodigoConducta.value = nextCodigo;
  }
);

const isDocumentacionCompleta = computed<boolean>(() => {
  return localCopiaCarnet.value && localCodigoConducta.value;
});

const pendientesCount = computed<number>(() => {
  let count = 0;
  if (!localCopiaCarnet.value) count += 1;
  if (!localCodigoConducta.value) count += 1;
  return count;
});

const hasUnsavedChanges = computed<boolean>(() => {
  return (
    localCopiaCarnet.value !== props.copiaCarnetEntregada ||
    localCodigoConducta.value !== props.codigoConductaFirmado
  );
});

function handleReset(): void {
  localCopiaCarnet.value = props.copiaCarnetEntregada;
  localCodigoConducta.value = props.codigoConductaFirmado;
}

function handleSubmit(): void {
  if (props.saving || props.readonly) return;
  emit('save', {
    entregoCertificadoNacimiento: localCopiaCarnet.value,
    firmoCodigoConducta: localCodigoConducta.value,
  });
}
</script>

<template>
  <section class="amandita-card doc-card" data-testid="voluntario-documentacion-card">
    <header class="doc-card__header">
      <div>
        <h2 class="doc-card__title">Documentación y Requisitos</h2>
        <p class="doc-card__subtitle">
          Control de entrega de copia de carnet de identidad y firma del código de conducta.
        </p>
      </div>

      <span
        class="doc-summary-badge"
        :class="
          isDocumentacionCompleta
            ? 'doc-summary-badge--complete'
            : 'doc-summary-badge--pending'
        "
        data-testid="doc-overall-badge"
      >
        {{
          isDocumentacionCompleta
            ? 'Documentación Completa'
            : `Documentación Pendiente (${pendientesCount})`
        }}
      </span>
    </header>

    <div class="amandita-wave-divider doc-card__divider" aria-hidden="true"></div>

    <div v-if="successMessage" class="amandita-alert-success doc-card__alert" role="status">
      {{ successMessage }}
    </div>

    <div
      v-if="errorMessage"
      class="amandita-alert-error doc-card__alert"
      role="alert"
      data-testid="doc-error-alert"
    >
      {{ errorMessage }}
    </div>

    <form class="doc-form" @submit.prevent="handleSubmit">
      <div class="doc-requirements">
        <div
          class="doc-req-row"
          :class="localCopiaCarnet ? 'doc-req-row--ok' : 'doc-req-row--pending'"
        >
          <div class="doc-req-row__info">
            <span class="doc-req-row__label">Copia de carnet de identidad</span>
            <span
              class="doc-req-pill"
              :class="localCopiaCarnet ? 'doc-req-pill--ok' : 'doc-req-pill--pending'"
              data-testid="doc-carnet-status"
            >
              {{ localCopiaCarnet ? 'Entregado' : 'Pendiente' }}
            </span>
          </div>

          <label class="doc-req-row__toggle">
            <input
              v-model="localCopiaCarnet"
              type="checkbox"
              :disabled="readonly || saving"
              data-testid="doc-carnet-checkbox"
            />
            <span>Marcar como entregado</span>
          </label>
        </div>

        <div
          class="doc-req-row"
          :class="localCodigoConducta ? 'doc-req-row--ok' : 'doc-req-row--pending'"
        >
          <div class="doc-req-row__info">
            <span class="doc-req-row__label">Código de conducta</span>
            <span
              class="doc-req-pill"
              :class="localCodigoConducta ? 'doc-req-pill--ok' : 'doc-req-pill--pending'"
              data-testid="doc-conducta-status"
            >
              {{ localCodigoConducta ? 'Firmado' : 'Pendiente' }}
            </span>
          </div>

          <label class="doc-req-row__toggle">
            <input
              v-model="localCodigoConducta"
              type="checkbox"
              :disabled="readonly || saving"
              data-testid="doc-conducta-checkbox"
            />
            <span>Marcar como firmado</span>
          </label>
        </div>
      </div>

      <div v-if="!readonly" class="doc-form__actions">
        <button
          v-if="hasUnsavedChanges"
          type="button"
          class="btn-amandita-secondary"
          :disabled="saving"
          @click="handleReset"
        >
          Descartar cambios
        </button>

        <button
          type="submit"
          class="btn-amandita-primary"
          :disabled="saving || !hasUnsavedChanges"
          data-testid="doc-save-button"
        >
          {{ saving ? 'Guardando...' : 'Guardar Documentación' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.doc-card {
  padding: 1.85rem 2rem;
}

.doc-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.doc-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.doc-card__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.doc-card__divider {
  margin: 1.15rem 0 1.35rem;
}

.doc-card__alert {
  margin-bottom: 1rem;
}

.doc-summary-badge {
  display: inline-block;
  padding: 0.32rem 0.85rem;
  font-size: 0.8rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.doc-summary-badge--complete {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.doc-summary-badge--pending {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.doc-requirements {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.doc-req-row {
  padding: 0.95rem 1.1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
}

.doc-req-row--ok {
  background-color: var(--bg-sage-tint);
}

.doc-req-row--pending {
  background-color: var(--bg-peach-tint);
}

.doc-req-row__info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.doc-req-row__label {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--text-primary);
}

.doc-req-pill {
  display: inline-block;
  padding: 0.2rem 0.68rem;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.doc-req-pill--ok {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.doc-req-pill--pending {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.doc-req-row__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.doc-form__actions {
  margin-top: 1.35rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}
</style>