<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useAsistenciaStore } from '../stores/asistencia.store';

const props = defineProps<{
  voluntarioId: number;
  voluntarioNombre?: string;
}>();

const asistenciaStore = useAsistenciaStore();
const fechaFiltro = ref<string>('');

const historial = computed(() => asistenciaStore.historialVoluntario);

async function cargarHistorial(): Promise<void> {
  if (!props.voluntarioId || props.voluntarioId <= 0) return;
  await asistenciaStore.fetchHistorialVoluntario(
    props.voluntarioId,
    fechaFiltro.value.trim() || undefined
  );
}

async function limpiarFiltroFecha(): Promise<void> {
  fechaFiltro.value = '';
  await cargarHistorial();
}

watch(
  () => props.voluntarioId,
  () => {
    void cargarHistorial();
  }
);

onMounted(() => {
  void cargarHistorial();
});
</script>

<template>
  <section class="amandita-card historial-card" data-testid="historial-asistencia-card">
    <header class="historial-card__header">
      <div>
        <h2 class="historial-card__title">Historial de Asistencia</h2>
        <p class="historial-card__subtitle">
          Registro de asistencias y ausencias de
          <strong>{{ voluntarioNombre || historial?.nombreCompleto || 'este voluntario' }}</strong>.
        </p>
      </div>

      <div v-if="historial" class="historial-card__stats" data-testid="historial-asistencia-stats">
        <span class="stat-pill stat-pill--total">Total: {{ historial.totalRegistros }}</span>
        <span class="stat-pill stat-pill--presente">
          Presentes: {{ historial.totalPresentes }}
        </span>
        <span class="stat-pill stat-pill--ausente">
          Ausentes: {{ historial.totalAusentes }}
        </span>
      </div>
    </header>

    <div class="amandita-wave-divider historial-card__divider" aria-hidden="true"></div>

    <div class="historial-filter-row">
      <div class="historial-filter-row__field">
        <label for="historialFechaFilter" class="amandita-label">Filtrar por fecha</label>
        <input
          id="historialFechaFilter"
          v-model="fechaFiltro"
          type="date"
          class="amandita-input historial-filter-row__input"
          data-testid="historial-fecha-filter"
          @change="cargarHistorial"
        />
      </div>

      <div class="historial-filter-row__actions">
        <button
          type="button"
          class="btn-amandita-secondary"
          :disabled="asistenciaStore.loadingHistorial"
          data-testid="historial-limpiar-fecha"
          @click="limpiarFiltroFecha"
        >
          Ver todo el historial
        </button>
      </div>
    </div>

    <div v-if="asistenciaStore.historialErrorMessage" class="amandita-alert-error" role="alert">
      {{ asistenciaStore.historialErrorMessage }}
    </div>

    <div v-else-if="asistenciaStore.loadingHistorial" class="historial-empty">
      Cargando historial de asistencia...
    </div>

    <div
      v-else-if="!historial || historial.registros.length === 0"
      class="historial-empty"
      data-testid="historial-asistencia-empty"
    >
      No existen registros de asistencia para este voluntario con el criterio actual.
    </div>

    <div v-else class="historial-table-wrap">
      <table class="historial-table" data-testid="historial-asistencia-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Horario Asignado</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="reg in historial.registros" :key="reg.id">
            <td>{{ reg.fecha }}</td>
            <td>
              {{ reg.horaInicio && reg.horaFin ? `${reg.horaInicio}-${reg.horaFin}` : '—' }}
            </td>
            <td>
              <span
                class="estado-pill"
                :class="reg.asistio ? 'estado-pill--presente' : 'estado-pill--ausente'"
              >
                {{ reg.estadoAsistencia }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.historial-card {
  padding: 1.85rem 2rem;
}

.historial-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.historial-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.historial-card__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.historial-card__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.stat-pill {
  display: inline-block;
  padding: 0.24rem 0.72rem;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.stat-pill--total {
  color: var(--text-primary);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
}

.stat-pill--presente {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.stat-pill--ausente {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.historial-card__divider {
  margin: 1.15rem 0 1.25rem;
}

.historial-filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.85rem;
  margin-bottom: 1.15rem;
}

.historial-filter-row__field {
  display: flex;
  flex-direction: column;
}

.historial-filter-row__input {
  min-width: 190px;
}

.historial-empty {
  padding: 1.4rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.historial-table-wrap {
  overflow-x: auto;
}

.historial-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.historial-table th,
.historial-table td {
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
}

.historial-table th {
  font-weight: 700;
  background-color: var(--bg-peach-tint);
}

.estado-pill {
  display: inline-block;
  padding: 0.2rem 0.68rem;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.estado-pill--presente {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.estado-pill--ausente {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}
</style>