<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import HorarioSemanalGrid from '../components/HorarioSemanalGrid.vue';
import { useHorarioStore } from '../stores/horario.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type {
  DiaSemanaNumero,
  HorarioDia,
  HorarioHistorial,
  PeriodoHistorialHorario,
  UpdateHorarioPayload,
} from '../types/horario';
import type { EstadoPeriodo, PeriodoVoluntariado } from '../types/voluntario';

interface DiaFormState {
  diaSemana: DiaSemanaNumero;
  nombre: string;
  habilitado: boolean;
  horaInicio: string;
  horaFin: string;
}

const DIAS_CATALOGO: ReadonlyArray<{ diaSemana: DiaSemanaNumero; nombre: string }> = [
  { diaSemana: 1, nombre: 'Lunes' },
  { diaSemana: 2, nombre: 'Martes' },
  { diaSemana: 3, nombre: 'Miércoles' },
  { diaSemana: 4, nombre: 'Jueves' },
  { diaSemana: 5, nombre: 'Viernes' },
  { diaSemana: 6, nombre: 'Sábado' },
];

const route = useRoute();
const horarioStore = useHorarioStore();
const voluntarioStore = useVoluntarioStore();

const voluntarioId = computed<number>(() => Number(route.params.id));
const nombreVoluntario = ref<string>('');
const estadoPeriodo = ref<EstadoPeriodo | null>(null);
const periodosVoluntario = ref<PeriodoVoluntariado[]>([]);
const loadingInitial = ref<boolean>(true);
const loadError = ref<string | null>(null);
const successMessage = ref<string | null>(null);

const activosActuales = ref<HorarioDia[]>([]);
const historialHorarios = ref<HorarioHistorial[]>([]);
const historialPorPeriodo = ref<PeriodoHistorialHorario[]>([]);

const isReadOnly = computed<boolean>(() => {
  return estadoPeriodo.value === 'Inactivo' || estadoPeriodo.value === 'Finalizado';
});

const readOnlyNoticeMessage = computed<string>(() => {
  if (estadoPeriodo.value === 'Finalizado') {
    return 'Este voluntario tiene su periodo Finalizado. No se pueden agregar ni modificar horarios mientras el periodo esté concluido; el historial se muestra en modo de solo lectura.';
  }
  return 'Este voluntario se encuentra actualmente en estado Inactivo. No se pueden agregar ni modificar horarios en este estado; la información se muestra en modo de solo lectura.';
});

function getEstadoBadgeClass(estado: string | null): string {
  if (estado === 'Activo') return 'horario-periodo-pill--active';
  return 'horario-periodo-pill--neutral';
}

function getPeriodoNumero(grupo: PeriodoHistorialHorario, index: number): number {
  if (grupo.periodoId !== null && grupo.periodoId !== undefined && periodosVoluntario.value.length > 0) {
    const foundIdx = periodosVoluntario.value.findIndex((p) => p.id === grupo.periodoId);
    if (foundIdx !== -1) {
      return periodosVoluntario.value.length - foundIdx;
    }
  }
  return historialPorPeriodo.value.length - index;
}

const diasForm = reactive<DiaFormState[]>(
  DIAS_CATALOGO.map((d) => ({
    diaSemana: d.diaSemana,
    nombre: d.nombre,
    habilitado: false,
    horaInicio: '08:00',
    horaFin: '12:00',
  }))
);

function normalizarDias(dias: HorarioDia[]): HorarioDia[] {
  return [...dias]
    .sort((a, b) => a.diaSemana - b.diaSemana)
    .map((d) => ({
      diaSemana: d.diaSemana,
      horaInicio: d.horaInicio,
      horaFin: d.horaFin,
    }));
}

function sonHorariosIguales(a: HorarioDia[], b: HorarioDia[]): boolean {
  const normA = normalizarDias(a);
  const normB = normalizarDias(b);
  if (normA.length !== normB.length) return false;
  for (let i = 0; i < normA.length; i++) {
    if (
      normA[i]!.diaSemana !== normB[i]!.diaSemana ||
      normA[i]!.horaInicio !== normB[i]!.horaInicio ||
      normA[i]!.horaFin !== normB[i]!.horaFin
    ) {
      return false;
    }
  }
  return true;
}

function sincronizarFormularioDesdeActivos(activos: HorarioDia[]): void {
  activosActuales.value = activos;
  for (const item of diasForm) {
    const match = activos.find((a) => a.diaSemana === item.diaSemana);
    if (match) {
      item.habilitado = true;
      item.horaInicio = match.horaInicio;
      item.horaFin = match.horaFin;
    } else {
      item.habilitado = false;
      item.horaInicio = '08:00';
      item.horaFin = '12:00';
    }
  }
}

function getRangoError(item: DiaFormState): string | null {
  if (!item.habilitado) return null;
  if (!item.horaInicio || !item.horaFin) {
    return 'Debes indicar hora de inicio y hora de fin.';
  }
  if (item.horaInicio >= item.horaFin) {
    return 'La hora de inicio debe ser menor que la hora de fin.';
  }
  return null;
}

const diasSeleccionadosActuales = computed<HorarioDia[]>(() =>
  diasForm
    .filter((item) => item.habilitado)
    .map((item) => ({
      diaSemana: item.diaSemana,
      horaInicio: item.horaInicio,
      horaFin: item.horaFin,
    }))
);

const hasSelectedDays = computed<boolean>(() => diasSeleccionadosActuales.value.length > 0);

const hasUnchangedSchedule = computed<boolean>(() => {
  if (activosActuales.value.length === 0) return false;
  return sonHorariosIguales(activosActuales.value, diasSeleccionadosActuales.value);
});

const hasInvalidRanges = computed<boolean>(() => {
  return diasForm.some((item) => getRangoError(item) !== null);
});

const canSubmit = computed<boolean>(() => {
  return (
    !loadingInitial.value &&
    !loadError.value &&
    !isReadOnly.value &&
    hasSelectedDays.value &&
    !hasUnchangedSchedule.value &&
    !hasInvalidRanges.value &&
    !horarioStore.loading
  );
});

async function loadData(): Promise<void> {
  if (!Number.isInteger(voluntarioId.value) || voluntarioId.value <= 0) {
    loadError.value = 'Identificador de voluntario inválido.';
    loadingInitial.value = false;
    return;
  }

  loadingInitial.value = true;
  loadError.value = null;
  successMessage.value = null;
  horarioStore.clearFeedback();

  const [voluntarioDetalle, horarioData] = await Promise.all([
    voluntarioStore.fetchVoluntarioById(voluntarioId.value),
    horarioStore.fetchHorarioVoluntario(voluntarioId.value),
  ]);

  if (!voluntarioDetalle || !horarioData) {
    loadError.value =
      horarioStore.errorMessage ??
      voluntarioStore.errorMessage ??
      'No se pudo cargar la información del horario del voluntario.';
    loadingInitial.value = false;
    return;
  }

  nombreVoluntario.value = voluntarioDetalle.nombreCompleto;
  estadoPeriodo.value = voluntarioDetalle.estadoPeriodo;
  periodosVoluntario.value = voluntarioDetalle.periodos;
  historialHorarios.value = horarioData.historial;
  historialPorPeriodo.value = horarioData.historialPorPeriodo ?? [];
  sincronizarFormularioDesdeActivos(horarioData.activos);
  loadingInitial.value = false;
}

async function handleSubmit(): Promise<void> {
  if (!canSubmit.value) return;

  successMessage.value = null;

  const payload: UpdateHorarioPayload = {
    dias: diasSeleccionadosActuales.value,
  };

  const updated = await horarioStore.updateHorarioVoluntario(voluntarioId.value, payload);

  if (updated) {
    historialHorarios.value = updated.historial;
    historialPorPeriodo.value = updated.historialPorPeriodo ?? [];
    sincronizarFormularioDesdeActivos(updated.activos);
    successMessage.value = 'Horario actualizado correctamente. El historial anterior se conservó.';
  }
}

onMounted(() => {
  void loadData();
});
</script>

<template>
  <div class="horario-edit-page amandita-backdrop">
    <main class="horario-edit-main">
      <div class="horario-edit-nav">
        <RouterLink :to="`/voluntarios/${voluntarioId}`" class="btn-amandita-secondary">
          ← Volver a la Ficha
        </RouterLink>
        <RouterLink to="/horarios" class="btn-amandita-secondary">
          Ver Vista General
        </RouterLink>
      </div>

      <div v-if="loadingInitial" class="amandita-card horario-edit-loading">
        Cargando jornada e historial del voluntario desde Neon DB...
      </div>

      <div v-else-if="loadError" class="amandita-alert-error" role="alert">
        {{ loadError }}
      </div>

      <template v-else>
        <div
          v-if="isReadOnly"
          class="readonly-notice"
          role="note"
          data-testid="horario-readonly-notice"
        >
          <span class="readonly-notice__badge">Modo Solo Lectura</span>
          <p class="readonly-notice__text">{{ readOnlyNoticeMessage }}</p>
        </div>

        <section class="amandita-card horario-edit-card">
          <header class="horario-edit-card__header">
            <div>
              <span class="horario-edit-card__eyebrow">Gestión de Jornada Individual</span>
              <h1 class="horario-edit-card__title" data-testid="horario-voluntario-nombre">
                {{ nombreVoluntario }}
              </h1>
              <p class="horario-edit-card__subtitle">
                Agrega, modifica o quita días de lunes a sábado y define los rangos horarios.
              </p>
            </div>
          </header>

          <div class="amandita-wave-divider horario-edit-card__divider" aria-hidden="true"></div>

          <div v-if="successMessage" class="amandita-alert-success" role="status">
            {{ successMessage }}
          </div>

          <div v-if="horarioStore.errorMessage" class="amandita-alert-error" role="alert">
            {{ horarioStore.errorMessage }}
          </div>

          <form class="horario-form" @submit.prevent="handleSubmit">
            <div class="horario-days-list">
              <div
                v-for="item in diasForm"
                :key="item.diaSemana"
                class="horario-day-row"
                :class="{
                  'horario-day-row--enabled': item.habilitado,
                  'horario-day-row--readonly': isReadOnly,
                }"
              >
                <label class="horario-day-row__toggle">
                  <input
                    v-model="item.habilitado"
                    type="checkbox"
                    :disabled="isReadOnly || horarioStore.loading"
                    :data-testid="`horario-dia-checkbox-${item.diaSemana}`"
                  />
                  <span class="horario-day-row__name">{{ item.nombre }}</span>
                </label>

                <div class="horario-day-row__times">
                  <div class="horario-day-row__time-field">
                    <label :for="`inicio-${item.diaSemana}`" class="amandita-label">
                      Hora inicio
                    </label>
                    <input
                      :id="`inicio-${item.diaSemana}`"
                      v-model="item.horaInicio"
                      type="time"
                      class="amandita-input"
                      :disabled="isReadOnly || !item.habilitado || horarioStore.loading"
                      :data-testid="`horario-inicio-${item.diaSemana}`"
                    />
                  </div>

                  <div class="horario-day-row__time-field">
                    <label :for="`fin-${item.diaSemana}`" class="amandita-label">
                      Hora fin
                    </label>
                    <input
                      :id="`fin-${item.diaSemana}`"
                      v-model="item.horaFin"
                      type="time"
                      class="amandita-input"
                      :disabled="isReadOnly || !item.habilitado || horarioStore.loading"
                      :data-testid="`horario-fin-${item.diaSemana}`"
                    />
                  </div>
                </div>

                <small v-if="getRangoError(item)" class="horario-day-row__error">
                  {{ getRangoError(item) }}
                </small>
              </div>
            </div>

            <div class="horario-form__actions">
              <button
                type="submit"
                class="btn-amandita-primary"
                :disabled="!canSubmit"
                data-testid="horario-save-button"
              >
                {{ horarioStore.loading ? 'Guardando...' : 'Guardar Horario' }}
              </button>
            </div>
          </form>
        </section>

        <section class="amandita-card horario-edit-card">
          <h2 class="horario-edit-section__title">Horario Semanal Vigente</h2>
          <HorarioSemanalGrid mode="individual" :dias-activos="activosActuales" />
        </section>

        <section class="amandita-card horario-edit-card">
          <h2 class="horario-edit-section__title">
            Historial de Cambios de Horario por Periodo
          </h2>

          <div v-if="historialPorPeriodo.length === 0" class="horario-edit-empty">
            No existen registros históricos para este voluntario.
          </div>

          <div v-else class="horario-periodos-list" data-testid="horario-historial-periodos">
            <article
              v-for="(grupo, gIdx) in historialPorPeriodo"
              :key="`periodo-grupo-${grupo.periodoId ?? gIdx}`"
              class="horario-periodo-block"
              :data-testid="`horario-periodo-grupo-${grupo.periodoId ?? gIdx}`"
            >
              <header class="horario-periodo-block__header">
                <div class="horario-periodo-block__identity">
                  <span class="horario-periodo-block__chip">
                    Periodo {{ getPeriodoNumero(grupo, gIdx) }}
                  </span>
                  <h3 class="horario-periodo-block__title">
                    {{ nombreVoluntario || 'Periodo de Voluntariado' }}
                  </h3>
                  <p class="horario-periodo-block__dates">
                    <span><strong>Ingreso:</strong> {{ grupo.fechaIngreso ?? 'No registrado' }}</span>
                    <span> • </span>
                    <span>
                      <strong>Conclusión:</strong> {{ grupo.fechaConclusion ?? 'En curso' }}
                    </span>
                  </p>
                </div>

                <span
                  v-if="grupo.estado"
                  class="horario-periodo-pill"
                  :class="getEstadoBadgeClass(grupo.estado)"
                >
                  {{ grupo.estado }}
                </span>
              </header>

              <div class="horario-versiones-list">
                <div
                  v-for="ver in grupo.versionesHorario"
                  :key="`${grupo.periodoId ?? gIdx}-version-${ver.version}`"
                  class="horario-version-card"
                >
                  <p class="horario-version-card__vigencia">
                    <strong>{{ ver.etiqueta }}</strong>
                    <span> • Fecha de inicio: {{ ver.fechaDesde }}</span>
                    <template v-if="ver.fechaHasta">
                      <span> • Fecha de finalización: {{ ver.fechaHasta }}</span>
                    </template>
                    <template v-else>
                      <span> • Vigente</span>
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
      </template>
    </main>
  </div>
</template>

<style scoped>
.horario-edit-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.horario-edit-main {
  max-width: 900px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.horario-edit-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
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

.horario-edit-card {
  padding: 1.85rem 2rem;
}

.horario-edit-loading,
.horario-edit-empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.horario-edit-card__eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.horario-edit-card__title {
  margin: 0.25rem 0 0;
  font-family: var(--font-display);
  font-size: 1.45rem;
  color: var(--text-primary);
}

.horario-edit-card__subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.horario-edit-card__divider {
  margin: 1.25rem 0 1.5rem;
}

.horario-days-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.horario-day-row {
  padding: 0.9rem 1.1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  display: grid;
  grid-template-columns: 160px 1fr;
  align-items: center;
  gap: 1rem;
}

.horario-day-row--enabled {
  background-color: var(--bg-sage-tint);
  border-color: var(--color-sage-deep);
}

.horario-day-row--readonly {
  opacity: 0.72;
}

.horario-day-row__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-weight: 700;
  color: var(--text-primary);
  cursor: pointer;
}

.horario-day-row__times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.horario-day-row__time-field {
  display: flex;
  flex-direction: column;
}

.horario-day-row__error {
  grid-column: 1 / -1;
  color: var(--status-error-text);
  font-size: 0.8rem;
  font-weight: 600;
}

.horario-form__actions {
  margin-top: 1.5rem;
  display: flex;
  justify-content: flex-end;
}

.horario-edit-section__title {
  margin: 0 0 1rem;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.horario-periodos-list {
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}

.horario-periodo-block {
  border: 1px solid var(--border-subtle);
  border-left: 4px solid var(--color-sage-deep);
  border-radius: var(--radius-md);
  padding: 1.1rem 1.25rem;
  background-color: var(--bg-sage-tint);
}

.horario-periodo-block__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.9rem;
}

.horario-periodo-block__identity {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.horario-periodo-block__chip {
  align-self: flex-start;
  padding: 0.18rem 0.65rem;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
}

.horario-periodo-block__title {
  margin: 0.1rem 0 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  color: var(--text-primary);
}

.horario-periodo-block__dates {
  margin: 0.2rem 0 0;
  padding: 0.45rem 0.7rem;
  border-radius: var(--radius-sm);
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  font-size: 0.84rem;
  color: var(--text-secondary);
}

.horario-periodo-pill {
  padding: 0.22rem 0.68rem;
  font-size: 0.76rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.horario-periodo-pill--active {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.horario-periodo-pill--neutral {
  color: var(--text-secondary);
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
}

.horario-versiones-list {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.horario-version-card {
  padding: 0.85rem 1rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--bg-surface-elevated);
}

.horario-version-card__vigencia {
  margin: 0 0 0.65rem;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

@media (max-width: 680px) {
  .horario-day-row {
    grid-template-columns: 1fr;
  }

  .horario-day-row__times {
    grid-template-columns: 1fr;
  }

  .horario-edit-card {
    padding: 1.4rem 1.2rem;
  }
}
</style>