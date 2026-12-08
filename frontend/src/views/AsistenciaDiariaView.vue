<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useAsistenciaStore } from '../stores/asistencia.store';
import { useAuthStore } from '../stores/auth.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type { AsistenciaDiariaItem } from '../types/asistencia';

const DIAS_NOMBRES: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

const authStore = useAuthStore();
const asistenciaStore = useAsistenciaStore();
const voluntarioStore = useVoluntarioStore();

const fechaInput = ref<string>(asistenciaStore.fechaSeleccionada);
const filtroFechaConsulta = ref<string>('');
const filtroVoluntarioConsulta = ref<number | ''>('');
const feedbackMessage = ref<string | null>(null);
const feedbackType = ref<'success' | 'error'>('success');

const nombreDiaSeleccionado = computed<string>(() => {
  return DIAS_NOMBRES[asistenciaStore.diaSemana] ?? '';
});

const totalPresentesDiarios = computed<number>(() => {
  return asistenciaStore.habilitados.filter((item) => item.asistio === true).length;
});

const totalAusentesDiarios = computed<number>(() => {
  return asistenciaStore.habilitados.filter((item) => item.asistio === false).length;
});

const totalPendientesDiarios = computed<number>(() => {
  return asistenciaStore.habilitados.filter(
    (item) => item.asistio === null || item.asistio === undefined
  ).length;
});

function setFeedback(message: string, type: 'success' | 'error'): void {
  feedbackMessage.value = message;
  feedbackType.value = type;
}

function formatHorario(item: AsistenciaDiariaItem): string {
  return `${item.horaInicio}-${item.horaFin}`;
}

function formatHorarioRegistro(horaInicio: string | null, horaFin: string | null): string {
  if (!horaInicio || !horaFin) return '—';
  return `${horaInicio}-${horaFin}`;
}

async function cargarDia(fecha?: string): Promise<void> {
  const target = (fecha ?? fechaInput.value).trim();
  if (target) {
    fechaInput.value = target;
  }
  await asistenciaStore.fetchAsistenciaDiaria(target || undefined);
  fechaInput.value = asistenciaStore.fechaSeleccionada;
}

async function handleDateChange(): Promise<void> {
  feedbackMessage.value = null;
  await cargarDia(fechaInput.value);
}

async function handleMarcarAsistencia(item: AsistenciaDiariaItem, asistio: boolean): Promise<void> {
  feedbackMessage.value = null;
  const esModificacion = item.asistenciaId !== null;
  const registro = await asistenciaStore.marcarAsistenciaDiaria(item, asistio);

  if (registro) {
    setFeedback(
      esModificacion
        ? `Asistencia de ${registro.nombreCompleto} (${registro.fecha}) actualizada a ${registro.estadoAsistencia}.`
        : `Asistencia de ${registro.nombreCompleto} (${registro.fecha}) registrada como ${registro.estadoAsistencia}.`,
      'success'
    );
    await aplicarFiltrosConsulta();
  } else if (asistenciaStore.errorMessage) {
    setFeedback(asistenciaStore.errorMessage, 'error');
  }
}

async function aplicarFiltrosConsulta(): Promise<void> {
  await asistenciaStore.fetchAsistenciasFiltradas({
    fecha: filtroFechaConsulta.value || undefined,
    voluntarioId: filtroVoluntarioConsulta.value || undefined,
  });
}

async function limpiarFiltrosConsulta(): Promise<void> {
  filtroFechaConsulta.value = '';
  filtroVoluntarioConsulta.value = '';
  await asistenciaStore.fetchAsistenciasFiltradas({});
}

watch(
  () => asistenciaStore.fechaSeleccionada,
  (nextFecha) => {
    fechaInput.value = nextFecha;
  }
);

onMounted(async () => {
  await authStore.hydrateSession();
  await Promise.all([
    cargarDia(asistenciaStore.fechaSeleccionada),
    voluntarioStore.fetchVoluntarios({}),
    asistenciaStore.fetchAsistenciasFiltradas({ fecha: asistenciaStore.fechaSeleccionada }),
  ]);
  filtroFechaConsulta.value = asistenciaStore.fechaSeleccionada;
});
</script>

<template>
  <div class="asistencia-page amandita-backdrop">
    <main class="asistencia-content">
      <header class="asistencia-header">
        <div>
          <span class="asistencia-header__eyebrow">Módulo 6 · Control Operativo</span>
          <h1 class="asistencia-header__title">Registro y Control de Asistencias</h1>
          <p class="asistencia-header__subtitle">
            Control diario basado en el periodo vigente, horario asignado y estado del voluntario.
          </p>
        </div>

        <div class="asistencia-header__actions">
          <RouterLink to="/horarios" class="btn-amandita-secondary">
            Ver Horarios
          </RouterLink>
          <RouterLink to="/voluntarios" class="btn-amandita-secondary">
            Ver Voluntarios
          </RouterLink>
        </div>
      </header>

      <div
        v-if="feedbackMessage"
        :class="feedbackType === 'success' ? 'amandita-alert-success' : 'amandita-alert-error'"
        role="status"
        data-testid="asistencia-feedback"
      >
        {{ feedbackMessage }}
      </div>

      <!-- Sección 1: Control Diario por Fecha -->
      <section class="amandita-card asistencia-card" data-testid="asistencia-diaria-section">
        <div class="asistencia-toolbar">
          <div class="asistencia-toolbar__date-group">
            <label for="fechaAsistenciaInput" class="amandita-label">
              Fecha para registrar asistencia
            </label>
            <div class="asistencia-toolbar__date-controls">
              <input
                id="fechaAsistenciaInput"
                v-model="fechaInput"
                type="date"
                class="amandita-input asistencia-date-input"
                :disabled="asistenciaStore.loadingDiaria"
                data-testid="asistencia-fecha-input"
                @change="handleDateChange"
              />
              <button
                type="button"
                class="btn-amandita-secondary"
                :disabled="asistenciaStore.loadingDiaria"
                data-testid="asistencia-refresh-button"
                @click="handleDateChange"
              >
                {{ asistenciaStore.loadingDiaria ? 'Cargando...' : 'Consultar Día' }}
              </button>
            </div>
          </div>

          <div class="asistencia-summary-pills">
            <span
              v-if="nombreDiaSeleccionado"
              class="asistencia-day-badge"
              data-testid="asistencia-dia-badge"
            >
              {{ nombreDiaSeleccionado }} · {{ asistenciaStore.fechaSeleccionada }}
            </span>
            <span class="summary-chip summary-chip--present">
              Presentes: {{ totalPresentesDiarios }}
            </span>
            <span class="summary-chip summary-chip--absent">
              Ausentes: {{ totalAusentesDiarios }}
            </span>
            <span class="summary-chip summary-chip--pending">
              Pendientes: {{ totalPendientesDiarios }}
            </span>
          </div>
        </div>

        <p class="asistencia-rules-note">
          Solo se muestran voluntarios con periodo <strong>Activo</strong> vigente y jornada asignada
          para <strong>{{ nombreDiaSeleccionado || 'el día seleccionado' }}</strong>. Voluntarios
          <strong>Inactivos</strong>, <strong>Finalizados</strong> o sin horario asignado ese día no
          aparecen.
        </p>

        <div v-if="asistenciaStore.errorMessage" class="amandita-alert-error" role="alert">
          {{ asistenciaStore.errorMessage }}
        </div>

        <div v-else-if="asistenciaStore.loadingDiaria" class="asistencia-empty">
          Cargando voluntarios habilitados para la fecha seleccionada...
        </div>

        <div
          v-else-if="asistenciaStore.esDomingo"
          class="asistencia-empty"
          data-testid="asistencia-domingo-notice"
        >
          La fecha seleccionada (<strong>{{ asistenciaStore.fechaSeleccionada }}</strong>) corresponde a
          <strong>domingo</strong>, día sin atención regular ni jornadas asignadas.
        </div>

        <div
          v-else-if="asistenciaStore.habilitados.length === 0"
          class="asistencia-empty"
          data-testid="asistencia-empty-diaria"
        >
          No hay voluntarios activos con horario asignado para el día
          <strong>{{ nombreDiaSeleccionado }}</strong> ({{ asistenciaStore.fechaSeleccionada }}).
        </div>

        <div v-else class="asistencia-table-wrap">
          <table class="asistencia-table" data-testid="asistencia-diaria-table">
            <thead>
              <tr>
                <th>Voluntario</th>
                <th>CI / Vinculación</th>
                <th>Horario Asignado</th>
                <th>Asistencia</th>
                <th>Acciones de Registro / Modificación</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in asistenciaStore.habilitados"
                :key="item.voluntarioId"
                :class="{
                  'asistencia-row--saving': asistenciaStore.savingId === item.voluntarioId,
                }"
                :data-testid="`asistencia-row-${item.voluntarioId}`"
              >
                <td>
                  <RouterLink
                    :to="`/voluntarios/${item.voluntarioId}`"
                    class="asistencia-voluntario-link"
                  >
                    {{ item.nombreCompleto }}
                  </RouterLink>
                </td>
                <td>
                  <span class="asistencia-submeta">
                    <code>{{ item.carnetIdentidad }}</code> · {{ item.tipoVinculacion }}
                  </span>
                </td>
                <td>
                  <span class="horario-pill">{{ formatHorario(item) }}</span>
                </td>
                <td>
                  <span
                    class="estado-asistencia-pill"
                    :class="{
                      'estado-asistencia-pill--presente': item.asistio === true,
                      'estado-asistencia-pill--ausente': item.asistio === false,
                      'estado-asistencia-pill--pendiente':
                        item.asistio === null || item.asistio === undefined,
                    }"
                    data-testid="asistencia-estado-badge"
                  >
                    <span class="estado-asistencia-pill__dot" aria-hidden="true"></span>
                    {{ item.estadoAsistencia }}
                  </span>
                </td>
                <td>
                  <div
                    class="asistencia-segmented"
                    :class="{
                      'asistencia-segmented--busy': asistenciaStore.savingId === item.voluntarioId,
                    }"
                    role="group"
                    :aria-label="`Marcar asistencia de ${item.nombreCompleto}`"
                  >
                    <button
                      type="button"
                      class="seg-btn seg-btn--presente"
                      :class="{
                        'seg-btn--active': item.asistio === true,
                        'seg-btn--idle': item.asistio !== true,
                      }"
                      :aria-pressed="item.asistio === true"
                      :disabled="asistenciaStore.savingId === item.voluntarioId"
                      data-testid="btn-marcar-presente"
                      @click="handleMarcarAsistencia(item, true)"
                    >
                      <span class="seg-btn__icon" aria-hidden="true">
                        {{ item.asistio === true ? '✓' : '○' }}
                      </span>
                      <span>Presente</span>
                    </button>

                    <button
                      type="button"
                      class="seg-btn seg-btn--ausente"
                      :class="{
                        'seg-btn--active': item.asistio === false,
                        'seg-btn--idle': item.asistio !== false,
                      }"
                      :aria-pressed="item.asistio === false"
                      :disabled="asistenciaStore.savingId === item.voluntarioId"
                      data-testid="btn-marcar-ausente"
                      @click="handleMarcarAsistencia(item, false)"
                    >
                      <span class="seg-btn__icon" aria-hidden="true">
                        {{ item.asistio === false ? '✕' : '○' }}
                      </span>
                      <span>Ausente</span>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Sección 2: Consulta de Asistencias por Fecha y Voluntario -->
      <section class="amandita-card asistencia-card" data-testid="asistencia-consulta-section">
        <header class="consulta-header">
          <div>
            <h2 class="consulta-header__title">Consulta de Asistencias Registradas</h2>
            <p class="consulta-header__subtitle">
              Filtra registros históricos por fecha y/o voluntario, y modifica el estado si es
              necesario.
            </p>
          </div>
        </header>

        <form class="consulta-filters" @submit.prevent="aplicarFiltrosConsulta">
          <div class="consulta-filters__field">
            <label for="filtroFechaAsistencia" class="amandita-label">Filtrar por fecha</label>
            <input
              id="filtroFechaAsistencia"
              v-model="filtroFechaConsulta"
              type="date"
              class="amandita-input"
              data-testid="filtro-fecha-consulta"
              @change="aplicarFiltrosConsulta"
            />
          </div>

          <div class="consulta-filters__field">
            <label for="filtroVoluntarioAsistencia" class="amandita-label">
              Filtrar por voluntario
            </label>
            <select
              id="filtroVoluntarioAsistencia"
              v-model="filtroVoluntarioConsulta"
              class="amandita-input"
              data-testid="filtro-voluntario-consulta"
              @change="aplicarFiltrosConsulta"
            >
              <option value="">Todos los voluntarios</option>
              <option
                v-for="vol in voluntarioStore.voluntarios"
                :key="vol.id"
                :value="vol.id"
              >
                {{ vol.nombreCompleto }} ({{ vol.carnetIdentidad }})
              </option>
            </select>
          </div>

          <div class="consulta-filters__actions">
            <button
              type="submit"
              class="btn-amandita-primary"
              :disabled="asistenciaStore.loadingConsulta"
              data-testid="btn-filtrar-asistencias"
            >
              Filtrar
            </button>
            <button
              type="button"
              class="btn-amandita-secondary"
              :disabled="asistenciaStore.loadingConsulta"
              data-testid="btn-limpiar-filtros-asistencias"
              @click="limpiarFiltrosConsulta"
            >
              Limpiar
            </button>
          </div>
        </form>

        <div v-if="asistenciaStore.consultaErrorMessage" class="amandita-alert-error" role="alert">
          {{ asistenciaStore.consultaErrorMessage }}
        </div>

        <div v-else-if="asistenciaStore.loadingConsulta" class="asistencia-empty">
          Consultando registros de asistencia...
        </div>

        <div
          v-else-if="asistenciaStore.registrosFiltrados.length === 0"
          class="asistencia-empty"
          data-testid="asistencia-consulta-empty"
        >
          No se encontraron registros de asistencia para los filtros seleccionados.
        </div>

        <div v-else class="asistencia-table-wrap">
          <table class="asistencia-table" data-testid="asistencia-consulta-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Voluntario</th>
                <th>Horario</th>
                <th>Estado</th>
                <th>Modificar</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="reg in asistenciaStore.registrosFiltrados"
                :key="reg.id"
                :class="{
                  'asistencia-row--saving': asistenciaStore.savingId === reg.voluntarioId,
                }"
                :data-testid="`consulta-row-${reg.id}`"
              >
                <td>{{ reg.fecha }}</td>
                <td>
                  <RouterLink
                    :to="`/voluntarios/${reg.voluntarioId}`"
                    class="asistencia-voluntario-link"
                  >
                    {{ reg.nombreCompleto }}
                  </RouterLink>
                </td>
                <td>{{ formatHorarioRegistro(reg.horaInicio, reg.horaFin) }}</td>
                <td>
                  <span
                    class="estado-asistencia-pill"
                    :class="
                      reg.asistio
                        ? 'estado-asistencia-pill--presente'
                        : 'estado-asistencia-pill--ausente'
                    "
                  >
                    <span class="estado-asistencia-pill__dot" aria-hidden="true"></span>
                    {{ reg.estadoAsistencia }}
                  </span>
                </td>
                <td>
                  <div
                    class="asistencia-segmented"
                    :class="{
                      'asistencia-segmented--busy': asistenciaStore.savingId === reg.voluntarioId,
                    }"
                    role="group"
                    :aria-label="`Modificar asistencia de ${reg.nombreCompleto}`"
                  >
                    <button
                      type="button"
                      class="seg-btn seg-btn--presente"
                      :class="{
                        'seg-btn--active': reg.asistio === true,
                        'seg-btn--idle': reg.asistio !== true,
                      }"
                      :aria-pressed="reg.asistio === true"
                      :disabled="asistenciaStore.savingId === reg.voluntarioId"
                      @click="
                        handleMarcarAsistencia(
                          {
                            voluntarioId: reg.voluntarioId,
                            nombreCompleto: reg.nombreCompleto,
                            carnetIdentidad: reg.carnetIdentidad,
                            tipoVinculacion: reg.tipoVinculacion,
                            periodoId: 0,
                            fechaIngreso: '',
                            fechaConclusion: null,
                            diaSemana: reg.diaSemana ?? 1,
                            horaInicio: reg.horaInicio ?? '',
                            horaFin: reg.horaFin ?? '',
                            asistenciaId: reg.id,
                            asistio: reg.asistio,
                            estadoAsistencia: reg.estadoAsistencia,
                          },
                          true
                        )
                      "
                    >
                      <span class="seg-btn__icon" aria-hidden="true">
                        {{ reg.asistio === true ? '✓' : '○' }}
                      </span>
                      <span>Presente</span>
                    </button>

                    <button
                      type="button"
                      class="seg-btn seg-btn--ausente"
                      :class="{
                        'seg-btn--active': reg.asistio === false,
                        'seg-btn--idle': reg.asistio !== false,
                      }"
                      :aria-pressed="reg.asistio === false"
                      :disabled="asistenciaStore.savingId === reg.voluntarioId"
                      @click="
                        handleMarcarAsistencia(
                          {
                            voluntarioId: reg.voluntarioId,
                            nombreCompleto: reg.nombreCompleto,
                            carnetIdentidad: reg.carnetIdentidad,
                            tipoVinculacion: reg.tipoVinculacion,
                            periodoId: 0,
                            fechaIngreso: '',
                            fechaConclusion: null,
                            diaSemana: reg.diaSemana ?? 1,
                            horaInicio: reg.horaInicio ?? '',
                            horaFin: reg.horaFin ?? '',
                            asistenciaId: reg.id,
                            asistio: reg.asistio,
                            estadoAsistencia: reg.estadoAsistencia,
                          },
                          false
                        )
                      "
                    >
                      <span class="seg-btn__icon" aria-hidden="true">
                        {{ reg.asistio === false ? '✕' : '○' }}
                      </span>
                      <span>Ausente</span>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.asistencia-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.asistencia-content {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.asistencia-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.asistencia-header__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.asistencia-header__title {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--text-primary);
}

.asistencia-header__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.asistencia-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.asistencia-card {
  padding: 1.6rem 1.75rem;
}

.asistencia-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.9rem;
}

.asistencia-toolbar__date-group {
  display: flex;
  flex-direction: column;
}

.asistencia-toolbar__date-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
}

.asistencia-date-input {
  min-width: 185px;
}

.asistencia-summary-pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.asistencia-day-badge {
  padding: 0.28rem 0.8rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
}

.summary-chip {
  padding: 0.25rem 0.72rem;
  font-size: 0.8rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.summary-chip--present {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.summary-chip--absent {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.summary-chip--pending {
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
}

.asistencia-rules-note {
  margin: 0 0 1.15rem;
  padding: 0.7rem 0.95rem;
  border-radius: var(--radius-md);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
  font-size: 0.84rem;
  color: var(--text-secondary);
}

.asistencia-empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.asistencia-table-wrap {
  overflow-x: auto;
}

.asistencia-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.asistencia-table th,
.asistencia-table td {
  padding: 0.78rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.asistencia-table th {
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
}

.asistencia-table tbody tr {
  transition: background-color var(--transition-fast);
}

.asistencia-table tbody tr:hover {
  background-color: var(--bg-sage-tint);
}

.asistencia-row--saving {
  background-color: color-mix(in srgb, var(--bg-peach-tint) 65%, transparent);
}

.asistencia-voluntario-link {
  font-weight: 700;
  color: var(--text-primary);
  text-decoration: none;
}

.asistencia-voluntario-link:hover {
  text-decoration: underline;
}

.asistencia-submeta {
  font-size: 0.84rem;
  color: var(--text-secondary);
}

.horario-pill {
  display: inline-block;
  padding: 0.22rem 0.65rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
  white-space: nowrap;
}

.estado-asistencia-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.26rem 0.78rem;
  font-size: 0.8rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
  transition: all var(--transition-fast);
}

.estado-asistencia-pill__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background-color: currentColor;
  flex-shrink: 0;
}

.estado-asistencia-pill--presente {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.estado-asistencia-pill--ausente {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.estado-asistencia-pill--pendiente {
  color: var(--text-secondary);
  background-color: var(--bg-surface);
  border: 1px dashed var(--border-subtle);
}

.estado-asistencia-pill--pendiente .estado-asistencia-pill__dot {
  opacity: 0.45;
}

/* Control segmentado interactivo Presente / Ausente */
.asistencia-segmented {
  display: inline-flex;
  align-items: center;
  padding: 0.22rem;
  gap: 0.25rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  box-shadow: inset 0 1px 2px rgba(43, 33, 26, 0.05);
  transition: opacity var(--transition-fast), transform var(--transition-fast);
}

.asistencia-segmented--busy {
  opacity: 0.65;
}

.seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  padding: 0.38rem 0.85rem;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1;
  border-radius: var(--radius-pill);
  border: 1px solid transparent;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 160ms ease,
    color 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease,
    transform 120ms ease,
    opacity 160ms ease;
}

.seg-btn:hover:not(:disabled) {
  transform: translateY(-1px);
}

.seg-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.seg-btn:focus-visible {
  outline: 2px solid var(--color-terracotta-accent);
  outline-offset: 2px;
}

.seg-btn:disabled {
  cursor: not-allowed;
}

.seg-btn__icon {
  font-size: 0.78rem;
  line-height: 1;
  font-weight: 800;
}

/* Estado NO seleccionado (apagado y sutil para que destaque el elegido) */
.seg-btn--idle {
  color: var(--text-muted);
  background-color: transparent;
  opacity: 0.72;
}

.seg-btn--presente.seg-btn--idle:hover:not(:disabled) {
  color: var(--status-success-text);
  background-color: color-mix(in srgb, var(--status-success-bg) 55%, transparent);
  border-color: color-mix(in srgb, var(--status-success-border) 55%, transparent);
  opacity: 1;
}

.seg-btn--ausente.seg-btn--idle:hover:not(:disabled) {
  color: var(--status-error-text);
  background-color: color-mix(in srgb, var(--status-error-bg) 55%, transparent);
  border-color: color-mix(in srgb, var(--status-error-border) 55%, transparent);
  opacity: 1;
}

/* Estado SELECCIONADO: Presente */
.seg-btn--presente.seg-btn--active {
  color: var(--text-on-sage);
  background: linear-gradient(
    180deg,
    var(--color-sage-soft) 0%,
    color-mix(in srgb, var(--color-sage-soft) 82%, var(--color-sage-deep)) 100%
  );
  border-color: var(--color-sage-deep);
  box-shadow:
    0 2px 6px rgba(43, 33, 26, 0.12),
    inset 0 0 0 1px color-mix(in srgb, var(--color-sage-deep) 40%, transparent);
  opacity: 1;
}

/* Estado SELECCIONADO: Ausente */
.seg-btn--ausente.seg-btn--active {
  color: var(--status-error-text);
  background: linear-gradient(
    180deg,
    var(--status-error-bg) 0%,
    color-mix(in srgb, var(--status-error-bg) 78%, var(--color-terracotta-accent)) 100%
  );
  border-color: var(--color-terracotta-accent);
  box-shadow:
    0 2px 6px rgba(166, 61, 42, 0.14),
    inset 0 0 0 1px color-mix(in srgb, var(--color-terracotta-accent) 35%, transparent);
  opacity: 1;
}

.consulta-header {
  margin-bottom: 1.1rem;
}

.consulta-header__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.consulta-header__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.consulta-filters {
  display: grid;
  grid-template-columns: 1fr 2fr auto;
  gap: 1rem;
  align-items: end;
  margin-bottom: 1.15rem;
}

.consulta-filters__field {
  display: flex;
  flex-direction: column;
}

.consulta-filters__actions {
  display: flex;
  gap: 0.6rem;
}

@media (max-width: 820px) {
  .consulta-filters {
    grid-template-columns: 1fr;
  }
}
</style>