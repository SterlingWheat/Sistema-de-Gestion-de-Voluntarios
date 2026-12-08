<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useDashboardStore } from '../stores/dashboard.store';

const authStore = useAuthStore();
const dashboardStore = useDashboardStore();

const fechaConsulta = ref<string>(dashboardStore.fechaReferencia);

const resumen = computed(() => dashboardStore.kpis?.resumenVoluntarios);
const asistencia = computed(() => dashboardStore.kpis?.asistenciaDia);
const jornadas = computed(() => dashboardStore.kpis?.proximasJornadas.jornadas ?? []);
const docPendiente = computed(() => dashboardStore.kpis?.documentacionPendiente);

async function cargarIndicadores(): Promise<void> {
  await dashboardStore.fetchKpis(fechaConsulta.value);
  fechaConsulta.value = dashboardStore.fechaReferencia;
}

async function handleDescargar(formato: 'excel' | 'pdf'): Promise<void> {
  await dashboardStore.descargarReporteVoluntarios(formato);
}

watch(
  () => dashboardStore.fechaReferencia,
  (nextFecha) => {
    fechaConsulta.value = nextFecha;
  }
);

onMounted(async () => {
  await authStore.hydrateSession();
  await cargarIndicadores();
});
</script>

<template>
  <div class="dashrep-page amandita-backdrop">
    <main class="dashrep-content">
      <header class="dashrep-header">
        <div>
          <span class="dashrep-header__eyebrow">Módulo 8 · Indicadores y Descargas</span>
          <h1 class="dashrep-header__title">Dashboard y Reportes Generales</h1>
          <p class="dashrep-header__subtitle">
            Panorama consolidado de voluntarios, asistencia diaria, próximas jornadas, documentación
            pendiente y exportación en PDF o Excel.
          </p>
        </div>

        <div class="dashrep-header__controls">
          <div class="dashrep-date-group">
            <label for="dashboardFechaInput" class="amandita-label">Fecha de referencia</label>
            <div class="dashrep-date-row">
              <input
                id="dashboardFechaInput"
                v-model="fechaConsulta"
                type="date"
                class="amandita-input dashrep-date-input"
                :disabled="dashboardStore.loadingKpis"
                data-testid="dashboard-fecha-input"
                @change="cargarIndicadores"
              />
              <button
                type="button"
                class="btn-amandita-secondary"
                :disabled="dashboardStore.loadingKpis"
                data-testid="dashboard-refresh-btn"
                @click="cargarIndicadores"
              >
                {{ dashboardStore.loadingKpis ? 'Actualizando...' : 'Actualizar' }}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div v-if="dashboardStore.errorKpis" class="amandita-alert-error" role="alert">
        {{ dashboardStore.errorKpis }}
      </div>

      <div v-else-if="dashboardStore.loadingKpis && !dashboardStore.kpis" class="amandita-card dashrep-empty">
        Cargando indicadores generales desde Neon DB...
      </div>

      <template v-else-if="dashboardStore.kpis">
        <!-- 8.1 Indicadores de Voluntarios -->
        <section class="dashrep-kpi-grid" aria-label="Indicadores generales de voluntarios">
          <article class="amandita-card kpi-card" data-testid="kpi-total-voluntarios">
            <span class="kpi-card__label">Total de voluntarios registrados</span>
            <strong class="kpi-card__value">{{ resumen?.totalRegistrados ?? 0 }}</strong>
            <span class="kpi-card__hint">Nómina total en el sistema</span>
          </article>

          <article class="amandita-card kpi-card kpi-card--active" data-testid="kpi-voluntarios-activos">
            <span class="kpi-card__label">Voluntarios activos</span>
            <strong class="kpi-card__value">{{ resumen?.activos ?? 0 }}</strong>
            <span class="kpi-card__hint">Periodo vigente activo</span>
          </article>

          <article
            class="amandita-card kpi-card kpi-card--inactive"
            data-testid="kpi-voluntarios-inactivos"
          >
            <span class="kpi-card__label">Voluntarios inactivos</span>
            <strong class="kpi-card__value">{{ resumen?.inactivos ?? 0 }}</strong>
            <span class="kpi-card__hint">Pausa temporal en periodo vigente</span>
          </article>

          <article
            class="amandita-card kpi-card kpi-card--finished"
            data-testid="kpi-voluntarios-finalizados"
          >
            <span class="kpi-card__label">Voluntarios finalizados</span>
            <strong class="kpi-card__value">{{ resumen?.finalizados ?? 0 }}</strong>
            <span class="kpi-card__hint">Último periodo concluido</span>
          </article>
        </section>

        <!-- 8.1 Indicadores de Asistencia del Día y Documentación Pendiente -->
        <section class="dashrep-kpi-grid dashrep-kpi-grid--secondary" aria-label="Asistencia y documentación">
          <article
            class="amandita-card kpi-card kpi-card--present"
            data-testid="kpi-asistencias-dia"
          >
            <span class="kpi-card__label">Asistencias del día ({{ asistencia?.fecha }})</span>
            <strong class="kpi-card__value">{{ asistencia?.totalAsistencias ?? 0 }}</strong>
            <span class="kpi-card__hint">Marcados como Presente</span>
          </article>

          <article
            class="amandita-card kpi-card kpi-card--absent"
            data-testid="kpi-ausencias-dia"
          >
            <span class="kpi-card__label">Ausencias del día ({{ asistencia?.fecha }})</span>
            <strong class="kpi-card__value">{{ asistencia?.totalAusencias ?? 0 }}</strong>
            <span class="kpi-card__hint">Marcados como Ausente</span>
          </article>

          <article
            class="amandita-card kpi-card kpi-card--warning"
            data-testid="kpi-doc-pendiente"
          >
            <span class="kpi-card__label">Voluntarios con documentación pendiente</span>
            <strong class="kpi-card__value">{{ docPendiente?.totalVoluntariosPendientes ?? 0 }}</strong>
            <span class="kpi-card__hint">
              Carnet: {{ docPendiente?.sinCopiaCarnet ?? 0 }} · Código:
              {{ docPendiente?.sinCodigoConducta ?? 0 }}
            </span>
          </article>

          <article class="amandita-card kpi-card kpi-card--info" data-testid="kpi-proximas-jornadas">
            <span class="kpi-card__label">Próximas jornadas programadas</span>
            <strong class="kpi-card__value">{{ dashboardStore.kpis.proximasJornadas.total }}</strong>
            <span class="kpi-card__hint">Próximos 7 días (Lunes a Sábado)</span>
          </article>
        </section>

        <!-- 8.2 Generación y Descarga de Reportes -->
        <section class="amandita-card dashrep-section" data-testid="reportes-section">
          <header class="dashrep-section__header">
            <div>
              <h2 class="dashrep-section__title">Generación de Reportes — Listado General de Voluntarios</h2>
              <p class="dashrep-section__subtitle">
                Exporta todos los voluntarios registrados o filtra por estado (Activo, Inactivo o
                Finalizado) en formatos PDF y Excel.
              </p>
            </div>
          </header>

          <div
            v-if="dashboardStore.reporteSuccess"
            class="amandita-alert-success dashrep-alert"
            role="status"
            data-testid="reporte-success-alert"
          >
            {{ dashboardStore.reporteSuccess }}
          </div>

          <div
            v-if="dashboardStore.reporteError"
            class="amandita-alert-error dashrep-alert"
            role="alert"
            data-testid="reporte-error-alert"
          >
            {{ dashboardStore.reporteError }}
          </div>

          <div class="reportes-toolbar">
            <div class="reportes-toolbar__field">
              <label for="reporteEstadoSelect" class="amandita-label">
                Filtrar por estado del periodo
              </label>
              <select
                id="reporteEstadoSelect"
                v-model="dashboardStore.filtroEstadoReporte"
                class="amandita-input reportes-select"
                :disabled="dashboardStore.downloadingFormato !== null"
                data-testid="reporte-estado-select"
              >
                <option value="">Todos los voluntarios (General)</option>
                <option value="Activo">Activo</option>
                <option value="Inactivo">Inactivo</option>
                <option value="Finalizado">Finalizado</option>
              </select>
            </div>

            <div class="reportes-toolbar__actions">
              <button
                type="button"
                class="btn-amandita-primary"
                :disabled="dashboardStore.downloadingFormato !== null"
                data-testid="btn-descargar-excel"
                @click="handleDescargar('excel')"
              >
                {{
                  dashboardStore.downloadingFormato === 'excel'
                    ? 'Generando Excel...'
                    : 'Descargar Excel (.xlsx)'
                }}
              </button>

              <button
                type="button"
                class="btn-amandita-secondary"
                :disabled="dashboardStore.downloadingFormato !== null"
                data-testid="btn-descargar-pdf"
                @click="handleDescargar('pdf')"
              >
                {{
                  dashboardStore.downloadingFormato === 'pdf'
                    ? 'Generando PDF...'
                    : 'Descargar PDF (.pdf)'
                }}
              </button>
            </div>
          </div>
        </section>

        <!-- Detalle: Próximas Jornadas Programadas -->
        <section class="amandita-card dashrep-section" data-testid="proximas-jornadas-section">
          <header class="dashrep-section__header">
            <div>
              <h2 class="dashrep-section__title">Próximas Jornadas Programadas</h2>
              <p class="dashrep-section__subtitle">
                Turnos asignados a voluntarios activos a partir de {{ dashboardStore.kpis.fechaReferencia }}.
              </p>
            </div>
            <RouterLink to="/horarios" class="btn-amandita-secondary">
              Ver Cuadrícula Completa
            </RouterLink>
          </header>

          <div v-if="jornadas.length === 0" class="dashrep-empty" data-testid="proximas-jornadas-empty">
            No hay próximas jornadas programadas en el rango consultado.
          </div>

          <div v-else class="dashrep-table-wrap">
            <table class="dashrep-table" data-testid="proximas-jornadas-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Día</th>
                  <th>Voluntario</th>
                  <th>Vinculación</th>
                  <th>Horario</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="j in jornadas" :key="`${j.fechaProgramada}-${j.voluntarioId}-${j.horaInicio}`">
                  <td>
                    <strong>{{ j.fechaProgramada }}</strong>
                    <span v-if="j.esHoy" class="today-tag">Hoy</span>
                  </td>
                  <td>{{ j.diaNombre }}</td>
                  <td>
                    <RouterLink :to="`/voluntarios/${j.voluntarioId}`" class="dashrep-link">
                      {{ j.nombreCompleto }}
                    </RouterLink>
                  </td>
                  <td>{{ j.tipoVinculacion }}</td>
                  <td>
                    <span class="slot-pill">{{ j.horaInicio }}-{{ j.horaFin }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Detalle: Voluntarios con Documentación Pendiente -->
        <section class="amandita-card dashrep-section" data-testid="doc-pendiente-section">
          <header class="dashrep-section__header">
            <div>
              <h2 class="dashrep-section__title">Voluntarios con Documentación Pendiente</h2>
              <p class="dashrep-section__subtitle">
                Requisitos faltantes en copia de carnet de identidad o firma de código de conducta.
              </p>
            </div>
            <RouterLink to="/voluntarios" class="btn-amandita-secondary">
              Ir a Voluntarios
            </RouterLink>
          </header>

          <div
            v-if="!docPendiente || docPendiente.voluntarios.length === 0"
            class="dashrep-empty"
            data-testid="doc-pendiente-empty"
          >
            Todos los voluntarios vigentes tienen su documentación completa.
          </div>

          <div v-else class="dashrep-table-wrap">
            <table class="dashrep-table" data-testid="doc-pendiente-table">
              <thead>
                <tr>
                  <th>Voluntario</th>
                  <th>CI</th>
                  <th>Estado</th>
                  <th>Requisitos Pendientes</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in docPendiente.voluntarios" :key="item.voluntarioId">
                  <td>
                    <RouterLink :to="`/voluntarios/${item.voluntarioId}`" class="dashrep-link">
                      {{ item.nombreCompleto }}
                    </RouterLink>
                  </td>
                  <td><code>{{ item.carnetIdentidad }}</code></td>
                  <td>{{ item.estadoPeriodo ?? 'Sin periodo' }}</td>
                  <td>
                    <span class="pending-pill">{{ item.pendientes.join(' · ') }}</span>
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
.dashrep-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.dashrep-content {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.dashrep-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.dashrep-header__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.dashrep-header__title {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--text-primary);
}

.dashrep-header__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.dashrep-date-group {
  display: flex;
  flex-direction: column;
}

.dashrep-date-row {
  display: flex;
  gap: 0.6rem;
  align-items: center;
}

.dashrep-date-input {
  min-width: 175px;
}

.dashrep-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.1rem;
}

.kpi-card {
  padding: 1.25rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  border-top: 4px solid var(--color-sage-deep);
}

.kpi-card--active {
  border-top-color: var(--status-success-border);
}

.kpi-card--inactive {
  border-top-color: var(--color-terracotta-accent);
}

.kpi-card--finished {
  border-top-color: var(--text-muted);
}

.kpi-card--present {
  border-top-color: var(--status-success-border);
}

.kpi-card--absent {
  border-top-color: var(--status-error-border);
}

.kpi-card--warning {
  border-top-color: var(--color-terracotta-accent);
}

.kpi-card--info {
  border-top-color: var(--color-sage-deep);
}

.kpi-card__label {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-secondary);
}

.kpi-card__value {
  font-family: var(--font-display);
  font-size: 1.85rem;
  line-height: 1.15;
  color: var(--text-primary);
}

.kpi-card__hint {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.dashrep-section {
  padding: 1.5rem 1.75rem;
}

.dashrep-section__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.15rem;
}

.dashrep-section__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.dashrep-section__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.dashrep-alert {
  margin-bottom: 1rem;
}

.reportes-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.reportes-toolbar__field {
  display: flex;
  flex-direction: column;
  min-width: 240px;
}

.reportes-select {
  min-width: 240px;
}

.reportes-toolbar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.dashrep-empty {
  padding: 1.4rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.dashrep-table-wrap {
  overflow-x: auto;
}

.dashrep-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.dashrep-table th,
.dashrep-table td {
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.dashrep-table th {
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
}

.dashrep-table tbody tr:hover {
  background-color: var(--bg-sage-tint);
}

.dashrep-link {
  font-weight: 700;
  color: var(--text-primary);
  text-decoration: none;
}

.dashrep-link:hover {
  text-decoration: underline;
}

.today-tag {
  margin-left: 0.45rem;
  padding: 0.14rem 0.55rem;
  font-size: 0.72rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
}

.slot-pill {
  display: inline-block;
  padding: 0.22rem 0.65rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
}

.pending-pill {
  display: inline-block;
  padding: 0.22rem 0.7rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
  border-radius: var(--radius-pill);
}

@media (max-width: 1024px) {
  .dashrep-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .dashrep-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>