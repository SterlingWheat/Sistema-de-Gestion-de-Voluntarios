<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import HorarioSemanalGrid from '../components/HorarioSemanalGrid.vue';
import VoluntarioDocumentacionCard from '../components/VoluntarioDocumentacionCard.vue';
import { useHorarioStore } from '../stores/horario.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type { HorarioDia, PeriodoHistorialHorario } from '../types/horario';
import type {
  EstadoPeriodo,
  UpdateVoluntarioDocumentacionPayload,
  VoluntarioDetalle,
} from '../types/voluntario';

const route = useRoute();
const voluntarioStore = useVoluntarioStore();
const horarioStore = useHorarioStore();

const voluntarioId = computed<number>(() => Number(route.params.id));
const voluntario = ref<VoluntarioDetalle | null>(null);
const diasHorarioActivo = ref<HorarioDia[]>([]);
const historialPorPeriodo = ref<PeriodoHistorialHorario[]>([]);
const loadingDetail = ref<boolean>(true);
const loadError = ref<string | null>(null);

const savingDoc = ref<boolean>(false);
const docErrorMessage = ref<string | null>(null);
const docSuccessMessage = ref<string | null>(null);

function getEstadoBadgeClass(estado: EstadoPeriodo | null): string {
  if (estado === 'Activo') return 'status-pill--active';
  if (estado === 'Finalizado') return 'status-pill--finished';
  return 'status-pill--inactive';
}

async function loadDetail(): Promise<void> {
  if (!Number.isInteger(voluntarioId.value) || voluntarioId.value <= 0) {
    loadError.value = 'Identificador de voluntario inválido.';
    loadingDetail.value = false;
    return;
  }

  loadingDetail.value = true;
  loadError.value = null;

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

async function handleSaveDocumentacion(
  payload: UpdateVoluntarioDocumentacionPayload
): Promise<void> {
  if (!voluntario.value || savingDoc.value) return;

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
          <RouterLink
            v-if="voluntario"
            :to="`/voluntarios/${voluntario.id}/horarios`"
            class="btn-amandita-secondary"
            data-testid="detail-horarios-link"
          >
            Gestionar Horario
          </RouterLink>
          <RouterLink
            v-if="voluntario"
            :to="`/voluntarios/${voluntario.id}/editar`"
            class="btn-amandita-primary"
            data-testid="detail-edit-link"
          >
            Editar Información
          </RouterLink>
        </div>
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

        <section class="amandita-card detail-card" data-testid="detail-horario-section">
          <div class="detail-horario-header">
            <div>
              <h2 class="detail-periodos__title">Horario Semanal Asignado</h2>
              <p class="detail-horario-subtitle">
                Jornada vigente de lunes a sábado para este voluntario o pasante.
              </p>
            </div>
            <RouterLink
              :to="`/voluntarios/${voluntario.id}/horarios`"
              class="btn-amandita-secondary"
            >
              Modificar Horario e Historial
            </RouterLink>
          </div>

          <HorarioSemanalGrid
            mode="individual"
            :dias-activos="diasHorarioActivo"
            empty-message="Aún no se han asignado días de jornada a este voluntario."
          />

          <div
            v-if="historialPorPeriodo.length > 0"
            class="detail-horario-historial"
            data-testid="detail-horario-historial"
          >
            <h3 class="detail-horario-historial__heading">
              Historial de Horarios por Periodo
            </h3>

            <div
              v-for="(grupo, gIdx) in historialPorPeriodo"
              :key="`detail-periodo-${grupo.periodoId ?? gIdx}`"
              class="detail-horario-periodo-group"
            >
              <div class="detail-horario-periodo-group__meta">
                <strong>
                  {{
                    voluntario.nombreCompleto
                      ? `Periodo de Voluntariado: ${voluntario.nombreCompleto}`
                      : grupo.periodoId
                        ? `Periodo #${grupo.periodoId}`
                        : 'Periodo de Voluntariado'
                  }}
                </strong>
                <span>
                  (Ingreso: {{ grupo.fechaIngreso ?? 'No registrado' }} — Conclusión:
                  {{ grupo.fechaConclusion ?? 'En curso' }})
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
            </div>
          </div>
        </section>

        <VoluntarioDocumentacionCard
          :copia-carnet-entregada="voluntario.entregoCertificadoNacimiento"
          :codigo-conducta-firmado="voluntario.firmoCodigoConducta"
          :saving="savingDoc"
          :error-message="docErrorMessage"
          :success-message="docSuccessMessage"
          @save="handleSaveDocumentacion"
        />

        <section class="amandita-card detail-card">
          <h2 class="detail-periodos__title">Historial de Periodos de Voluntariado</h2>

          <div v-if="voluntario.periodos.length === 0" class="detail-empty">
            No existen periodos registrados para este voluntario.
          </div>

          <div v-else class="detail-table-wrap">
            <table class="detail-table">
              <thead>
                <tr>
                  <th>Fecha de Ingreso</th>
                  <th>Fecha de Conclusión</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="periodo in voluntario.periodos" :key="periodo.id">
                  <td>{{ periodo.fechaIngreso }}</td>
                  <td>{{ periodo.fechaConclusion ?? '—' }}</td>
                  <td>
                    <span class="status-pill" :class="getEstadoBadgeClass(periodo.estado)">
                      {{ periodo.estado }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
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

.detail-horario-historial {
  margin-top: 1.65rem;
  padding-top: 1.35rem;
  border-top: 1px dashed var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.detail-horario-historial__heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  color: var(--text-primary);
}

.detail-horario-periodo-group {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.detail-horario-periodo-group__meta {
  font-size: 0.85rem;
  color: var(--text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.detail-horario-versiones {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.detail-horario-version-item {
  padding: 0.85rem 1rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--bg-surface);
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

.detail-periodos__title {
  margin: 0 0 0.25rem;
  font-family: var(--font-display);
  font-size: 1.2rem;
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
}

.detail-table th {
  font-weight: 700;
  background-color: var(--bg-peach-tint);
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