<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type { CreateVoluntarioPayload, TipoVinculacion } from '../types/voluntario';

const router = useRouter();
const voluntarioStore = useVoluntarioStore();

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
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion | '';
  fechaIngreso: string;
  fechaConclusion: string;
  entregoCertificadoNacimiento: boolean;
  firmoCodigoConducta: boolean;
}>({
  nombreCompleto: '',
  carnetIdentidad: '',
  celular: '',
  institucion: '',
  carrera: '',
  tipoVinculacion: '',
  fechaIngreso: getTodayIsoDate(),
  fechaConclusion: '',
  entregoCertificadoNacimiento: false,
  firmoCodigoConducta: false,
});

const submittedAttempt = ref<boolean>(false);

const fechaConclusionBeforeIngreso = computed<boolean>(() => {
  if (!form.fechaIngreso || !form.fechaConclusion) return false;
  return form.fechaConclusion < form.fechaIngreso;
});

const canSubmit = computed<boolean>(() => {
  return (
    form.nombreCompleto.trim().length >= 3 &&
    form.carnetIdentidad.trim().length >= 4 &&
    form.celular.trim().length >= 7 &&
    form.institucion.trim().length >= 2 &&
    form.carrera.trim().length >= 2 &&
    (form.tipoVinculacion === 'Voluntario' || form.tipoVinculacion === 'Pasante') &&
    form.fechaIngreso.trim().length > 0 &&
    !fechaConclusionBeforeIngreso.value &&
    !voluntarioStore.loading
  );
});

function getBackendFieldError(field: keyof CreateVoluntarioPayload): string | null {
  const errors = voluntarioStore.fieldErrors?.[field];
  if (!errors || errors.length === 0) {
    return null;
  }
  return errors[0] ?? null;
}

async function handleSubmit(): Promise<void> {
  submittedAttempt.value = true;
  if (!canSubmit.value || !form.tipoVinculacion) return;

  const payload: CreateVoluntarioPayload = {
    nombreCompleto: form.nombreCompleto.trim(),
    carnetIdentidad: form.carnetIdentidad.trim(),
    celular: form.celular.trim(),
    institucion: form.institucion.trim(),
    carrera: form.carrera.trim(),
    tipoVinculacion: form.tipoVinculacion,
    fechaIngreso: form.fechaIngreso,
    fechaConclusion: form.fechaConclusion.trim() ? form.fechaConclusion.trim() : null,
    entregoCertificadoNacimiento: form.entregoCertificadoNacimiento,
    firmoCodigoConducta: form.firmoCodigoConducta,
  };

  const created = await voluntarioStore.createVoluntario(payload);

  if (created) {
    await router.push({
      path: '/voluntarios',
      query: { created: created.nombreCompleto },
    });
  }
}
</script>

<template>
  <div class="create-page amandita-backdrop">
    <main class="create-main">
      <section class="create-card amandita-card">
        <header class="create-card__header">
          <div class="create-card__heading-row">
            <div>
              <h1 class="create-card__heading">Registro de Nuevo Voluntario o Pasante</h1>
              <p class="create-card__subtitle">
                Completa los datos personales, académicos y de vinculación institucional.
              </p>
            </div>
            <RouterLink to="/voluntarios" class="btn-amandita-secondary">
              ← Volver al Listado
            </RouterLink>
          </div>
        </header>

        <div class="amandita-wave-divider create-card__divider" aria-hidden="true"></div>

        <form class="create-form" novalidate @submit.prevent="handleSubmit">
          <div
            v-if="voluntarioStore.errorMessage"
            class="amandita-alert-error"
            role="alert"
            data-testid="voluntario-create-error"
          >
            {{ voluntarioStore.errorMessage }}
          </div>

          <div class="create-form__grid">
            <div class="create-form__field create-form__field--full">
              <label for="nombreCompleto" class="amandita-label">Nombre completo *</label>
              <input
                id="nombreCompleto"
                v-model="form.nombreCompleto"
                type="text"
                class="amandita-input"
                placeholder="Ej. Valeria Andrea Mamani Quispe"
                :disabled="voluntarioStore.loading"
                required
              />
              <small v-if="getBackendFieldError('nombreCompleto')" class="create-form__error">
                {{ getBackendFieldError('nombreCompleto') }}
              </small>
              <small
                v-else-if="submittedAttempt && form.nombreCompleto.trim().length < 3"
                class="create-form__error"
              >
                El nombre completo es obligatorio (mínimo 3 caracteres).
              </small>
            </div>

            <div class="create-form__field">
              <label for="carnetIdentidad" class="amandita-label">Carnet de identidad *</label>
              <input
                id="carnetIdentidad"
                v-model="form.carnetIdentidad"
                type="text"
                class="amandita-input"
                placeholder="Ej. 8392014 LP"
                :disabled="voluntarioStore.loading"
                required
              />
              <small v-if="getBackendFieldError('carnetIdentidad')" class="create-form__error">
                {{ getBackendFieldError('carnetIdentidad') }}
              </small>
              <small
                v-else-if="submittedAttempt && form.carnetIdentidad.trim().length < 4"
                class="create-form__error"
              >
                El carnet de identidad es obligatorio.
              </small>
            </div>

            <div class="create-form__field">
              <label for="celular" class="amandita-label">Número de celular *</label>
              <input
                id="celular"
                v-model="form.celular"
                type="tel"
                class="amandita-input"
                placeholder="Ej. 71298456"
                :disabled="voluntarioStore.loading"
                required
              />
              <small v-if="getBackendFieldError('celular')" class="create-form__error">
                {{ getBackendFieldError('celular') }}
              </small>
              <small
                v-else-if="submittedAttempt && form.celular.trim().length < 7"
                class="create-form__error"
              >
                El número de celular es obligatorio.
              </small>
            </div>

            <div class="create-form__field">
              <label for="institucion" class="amandita-label">Universidad o instituto *</label>
              <input
                id="institucion"
                v-model="form.institucion"
                type="text"
                class="amandita-input"
                placeholder="Ej. Universidad Católica Boliviana"
                :disabled="voluntarioStore.loading"
                required
              />
              <small v-if="getBackendFieldError('institucion')" class="create-form__error">
                {{ getBackendFieldError('institucion') }}
              </small>
              <small
                v-else-if="submittedAttempt && form.institucion.trim().length < 2"
                class="create-form__error"
              >
                La universidad o instituto es obligatoria.
              </small>
            </div>

            <div class="create-form__field">
              <label for="carrera" class="amandita-label">Carrera *</label>
              <input
                id="carrera"
                v-model="form.carrera"
                type="text"
                class="amandita-input"
                placeholder="Ej. Psicología"
                :disabled="voluntarioStore.loading"
                required
              />
              <small v-if="getBackendFieldError('carrera')" class="create-form__error">
                {{ getBackendFieldError('carrera') }}
              </small>
              <small
                v-else-if="submittedAttempt && form.carrera.trim().length < 2"
                class="create-form__error"
              >
                La carrera es obligatoria.
              </small>
            </div>

            <div class="create-form__field create-form__field--full">
              <label for="tipoVinculacion" class="amandita-label">
                Tipo de vinculación institucional *
              </label>
              <select
                id="tipoVinculacion"
                v-model="form.tipoVinculacion"
                class="amandita-input"
                :disabled="voluntarioStore.loading"
                required
              >
                <option value="" disabled>Selecciona una opción</option>
                <option value="Voluntario">Voluntario</option>
                <option value="Pasante">Pasante</option>
              </select>
              <small v-if="getBackendFieldError('tipoVinculacion')" class="create-form__error">
                {{ getBackendFieldError('tipoVinculacion') }}
              </small>
              <small
                v-else-if="submittedAttempt && !form.tipoVinculacion"
                class="create-form__error"
              >
                Debes seleccionar Voluntario o Pasante.
              </small>
            </div>

            <div class="create-form__field">
              <label for="fechaIngreso" class="amandita-label">Fecha de ingreso *</label>
              <input
                id="fechaIngreso"
                v-model="form.fechaIngreso"
                type="date"
                class="amandita-input"
                :disabled="voluntarioStore.loading"
                required
              />
              <small v-if="getBackendFieldError('fechaIngreso')" class="create-form__error">
                {{ getBackendFieldError('fechaIngreso') }}
              </small>
            </div>

            <div class="create-form__field">
              <label for="fechaConclusion" class="amandita-label">
                Fecha de conclusión (opcional)
              </label>
              <input
                id="fechaConclusion"
                v-model="form.fechaConclusion"
                type="date"
                class="amandita-input"
                :disabled="voluntarioStore.loading"
              />
              <small v-if="fechaConclusionBeforeIngreso" class="create-form__error">
                La fecha de conclusión no puede ser anterior a la fecha de ingreso.
              </small>
              <small v-else-if="getBackendFieldError('fechaConclusion')" class="create-form__error">
                {{ getBackendFieldError('fechaConclusion') }}
              </small>
            </div>

            <div class="create-form__checks create-form__field--full">
              <label class="create-form__checkbox-label">
                <input
                  v-model="form.entregoCertificadoNacimiento"
                  type="checkbox"
                  :disabled="voluntarioStore.loading"
                />
                <span>Entregó copia de carnet de identidad</span>
              </label>

              <label class="create-form__checkbox-label">
                <input
                  v-model="form.firmoCodigoConducta"
                  type="checkbox"
                  :disabled="voluntarioStore.loading"
                />
                <span>Firmó código de conducta</span>
              </label>
            </div>
          </div>

          <div class="create-form__actions">
            <RouterLink to="/voluntarios" class="btn-amandita-secondary">
              Cancelar
            </RouterLink>
            <button
              type="submit"
              class="btn-amandita-primary"
              :disabled="!canSubmit"
              data-testid="voluntario-create-submit"
            >
              {{ voluntarioStore.loading ? 'Registrando...' : 'Registrar Voluntario' }}
            </button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>

<style scoped>
.create-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.create-main {
  max-width: 720px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.create-card {
  padding: 2rem;
}

.create-card__heading-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.create-card__heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.4rem;
}

.create-card__subtitle {
  margin: 0.35rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.create-card__divider {
  margin: 1.25rem 0 1.5rem;
}

.create-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.15rem;
}

.create-form__field--full {
  grid-column: 1 / -1;
}

.create-form__checks {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
  padding-top: 0.25rem;
}

.create-form__checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--text-primary);
  cursor: pointer;
}

.create-form__error {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: var(--status-error-text);
}

.create-form__actions {
  margin-top: 1.6rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

@media (max-width: 600px) {
  .create-form__grid {
    grid-template-columns: 1fr;
  }

  .create-card {
    padding: 1.5rem 1.25rem;
  }
}
</style>