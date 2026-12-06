<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type { EstadoPeriodo, TipoVinculacion, UpdateVoluntarioPayload } from '../types/voluntario';

const route = useRoute();
const router = useRouter();
const voluntarioStore = useVoluntarioStore();

const voluntarioId = computed<number>(() => Number(route.params.id));

const form = reactive<{
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion;
}>({
  nombreCompleto: '',
  carnetIdentidad: '',
  celular: '',
  institucion: '',
  carrera: '',
  tipoVinculacion: 'Voluntario',
});

const estadoPeriodoActual = ref<EstadoPeriodo | null>(null);
const fechaIngresoActual = ref<string | null>(null);
const loadingInitial = ref<boolean>(true);
const loadError = ref<string | null>(null);

const isReadOnly = computed<boolean>(() => {
  return (
    estadoPeriodoActual.value === 'Inactivo' || estadoPeriodoActual.value === 'Finalizado'
  );
});

const readOnlyNoticeMessage = computed<string>(() => {
  if (estadoPeriodoActual.value === 'Finalizado') {
    return 'Este voluntario tiene su periodo Finalizado. Sus datos se muestran en modo de solo lectura y no pueden modificarse en este estado.';
  }
  return 'Este voluntario se encuentra en estado Inactivo. Sus datos se muestran en modo de solo lectura y no pueden modificarse mientras permanezca inactivo.';
});

const canSubmit = computed<boolean>(() => {
  return (
    !loadingInitial.value &&
    !loadError.value &&
    !isReadOnly.value &&
    form.nombreCompleto.trim().length >= 3 &&
    form.carnetIdentidad.trim().length >= 4 &&
    form.celular.trim().length >= 7 &&
    form.institucion.trim().length >= 2 &&
    form.carrera.trim().length >= 2 &&
    (form.tipoVinculacion === 'Voluntario' || form.tipoVinculacion === 'Pasante') &&
    !voluntarioStore.loading
  );
});

function getBackendFieldError(field: keyof UpdateVoluntarioPayload): string | null {
  const errors = voluntarioStore.fieldErrors?.[field];
  if (!errors || errors.length === 0) {
    return null;
  }
  return errors[0] ?? null;
}

async function loadVoluntarioData(): Promise<void> {
  if (!Number.isInteger(voluntarioId.value) || voluntarioId.value <= 0) {
    loadError.value = 'Identificador de voluntario inválido.';
    loadingInitial.value = false;
    return;
  }

  loadingInitial.value = true;
  loadError.value = null;
  voluntarioStore.clearFeedback();

  const detail = await voluntarioStore.fetchVoluntarioById(voluntarioId.value);

  if (!detail) {
    loadError.value =
      voluntarioStore.errorMessage ?? 'No se pudo cargar la información del voluntario.';
    loadingInitial.value = false;
    return;
  }

  form.nombreCompleto = detail.nombreCompleto;
  form.carnetIdentidad = detail.carnetIdentidad;
  form.celular = detail.celular;
  form.institucion = detail.institucion;
  form.carrera = detail.carrera;
  form.tipoVinculacion = detail.tipoVinculacion;
  estadoPeriodoActual.value = detail.estadoPeriodo;
  fechaIngresoActual.value = detail.fechaIngreso;
  loadingInitial.value = false;
}

async function handleSubmit(): Promise<void> {
  if (!canSubmit.value) return;

  const payload: UpdateVoluntarioPayload = {
    nombreCompleto: form.nombreCompleto.trim(),
    carnetIdentidad: form.carnetIdentidad.trim(),
    celular: form.celular.trim(),
    institucion: form.institucion.trim(),
    carrera: form.carrera.trim(),
    tipoVinculacion: form.tipoVinculacion,
  };

  const updated = await voluntarioStore.updateVoluntario(voluntarioId.value, payload);

  if (updated) {
    await router.push({
      path: '/voluntarios',
      query: { updated: updated.nombreCompleto },
    });
  }
}

onMounted(() => {
  void loadVoluntarioData();
});
</script>

<template>
  <div class="edit-page amandita-backdrop">
    <main class="edit-main">
      <section class="edit-card amandita-card">
        <header class="edit-card__header">
          <div class="edit-card__heading-row">
            <div>
              <h1 class="edit-card__heading">Editar Información del Voluntario</h1>
              <p class="edit-card__subtitle">
                Modifica los datos personales, académicos o de vinculación sin alterar el historial
                de periodos.
                <span v-if="fechaIngresoActual"> (Ingreso: {{ fechaIngresoActual }})</span>
              </p>
            </div>
            <div class="edit-card__header-actions">
              <span
                v-if="!loadingInitial && !loadError && estadoPeriodoActual"
                class="edit-status-badge"
                :class="
                  estadoPeriodoActual === 'Activo'
                    ? 'edit-status-badge--active'
                    : 'edit-status-badge--neutral'
                "
              >
                Periodo: {{ estadoPeriodoActual }}
              </span>
              <RouterLink :to="`/voluntarios/${voluntarioId}`" class="btn-amandita-secondary">
                Ver Ficha
              </RouterLink>
            </div>
          </div>
        </header>

        <div class="amandita-wave-divider edit-card__divider" aria-hidden="true"></div>

        <div v-if="loadingInitial" class="edit-loading">
          Cargando datos del voluntario desde Neon DB...
        </div>

        <div v-else-if="loadError" class="amandita-alert-error" role="alert">
          {{ loadError }}
        </div>

        <form v-else class="edit-form" novalidate @submit.prevent="handleSubmit">
          <div
            v-if="isReadOnly"
            class="readonly-notice"
            role="note"
            data-testid="voluntario-edit-readonly-notice"
          >
            <span class="readonly-notice__badge">Modo Solo Lectura</span>
            <p class="readonly-notice__text">{{ readOnlyNoticeMessage }}</p>
          </div>

          <div
            v-if="voluntarioStore.errorMessage"
            class="amandita-alert-error"
            role="alert"
            data-testid="voluntario-edit-error"
          >
            {{ voluntarioStore.errorMessage }}
          </div>

          <div class="edit-form__grid">
            <div class="edit-form__field edit-form__field--full">
              <label for="nombreCompleto" class="amandita-label">Nombre completo *</label>
              <input
                id="nombreCompleto"
                v-model="form.nombreCompleto"
                type="text"
                class="amandita-input"
                :disabled="isReadOnly || voluntarioStore.loading"
                :readonly="isReadOnly"
                required
              />
              <small v-if="getBackendFieldError('nombreCompleto')" class="edit-form__error">
                {{ getBackendFieldError('nombreCompleto') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="carnetIdentidad" class="amandita-label">Carnet de identidad *</label>
              <input
                id="carnetIdentidad"
                v-model="form.carnetIdentidad"
                type="text"
                class="amandita-input"
                :disabled="isReadOnly || voluntarioStore.loading"
                :readonly="isReadOnly"
                required
              />
              <small v-if="getBackendFieldError('carnetIdentidad')" class="edit-form__error">
                {{ getBackendFieldError('carnetIdentidad') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="celular" class="amandita-label">Número de celular *</label>
              <input
                id="celular"
                v-model="form.celular"
                type="tel"
                class="amandita-input"
                :disabled="isReadOnly || voluntarioStore.loading"
                :readonly="isReadOnly"
                required
              />
              <small v-if="getBackendFieldError('celular')" class="edit-form__error">
                {{ getBackendFieldError('celular') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="institucion" class="amandita-label">Universidad o instituto *</label>
              <input
                id="institucion"
                v-model="form.institucion"
                type="text"
                class="amandita-input"
                :disabled="isReadOnly || voluntarioStore.loading"
                :readonly="isReadOnly"
                required
              />
              <small v-if="getBackendFieldError('institucion')" class="edit-form__error">
                {{ getBackendFieldError('institucion') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="carrera" class="amandita-label">Carrera *</label>
              <input
                id="carrera"
                v-model="form.carrera"
                type="text"
                class="amandita-input"
                :disabled="isReadOnly || voluntarioStore.loading"
                :readonly="isReadOnly"
                required
              />
              <small v-if="getBackendFieldError('carrera')" class="edit-form__error">
                {{ getBackendFieldError('carrera') }}
              </small>
            </div>

            <div class="edit-form__field edit-form__field--full">
              <label for="tipoVinculacion" class="amandita-label">
                Tipo de vinculación institucional *
              </label>
              <select
                id="tipoVinculacion"
                v-model="form.tipoVinculacion"
                class="amandita-input"
                :disabled="isReadOnly || voluntarioStore.loading"
                required
              >
                <option value="Voluntario">Voluntario</option>
                <option value="Pasante">Pasante</option>
              </select>
              <small v-if="getBackendFieldError('tipoVinculacion')" class="edit-form__error">
                {{ getBackendFieldError('tipoVinculacion') }}
              </small>
            </div>
          </div>

          <div class="edit-form__actions">
            <RouterLink to="/voluntarios" class="btn-amandita-secondary">
              {{ isReadOnly ? 'Volver al Listado' : 'Cancelar' }}
            </RouterLink>
            <button
              v-if="!isReadOnly"
              type="submit"
              class="btn-amandita-primary"
              :disabled="!canSubmit"
              data-testid="voluntario-edit-submit"
            >
              {{ voluntarioStore.loading ? 'Guardando...' : 'Guardar Cambios' }}
            </button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>

<style scoped>
.edit-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.edit-main {
  max-width: 720px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.edit-card {
  padding: 2rem;
}

.edit-card__heading-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.edit-card__header-actions {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.edit-card__heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.4rem;
}

.edit-card__subtitle {
  margin: 0.35rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.edit-card__divider {
  margin: 1.25rem 0 1.5rem;
}

.readonly-notice {
  margin-bottom: 1.25rem;
  padding: 1rem 1.2rem;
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
  font-size: 0.88rem;
  color: var(--text-primary);
  line-height: 1.45;
}

.edit-status-badge {
  padding: 0.3rem 0.75rem;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.edit-status-badge--active {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.edit-status-badge--neutral {
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
}

.edit-loading {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.edit-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.15rem;
}

.edit-form__field--full {
  grid-column: 1 / -1;
}

.edit-form__error {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: var(--status-error-text);
}

.edit-form__actions {
  margin-top: 1.6rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

@media (max-width: 600px) {
  .edit-form__grid {
    grid-template-columns: 1fr;
  }

  .edit-card {
    padding: 1.5rem 1.25rem;
  }
}
</style>