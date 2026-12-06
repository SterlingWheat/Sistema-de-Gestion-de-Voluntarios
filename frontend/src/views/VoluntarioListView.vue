<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import CambiarEstadoVoluntarioModal, {
  type CambiarEstadoModalSubmitPayload,
  type EstadoModalMode,
} from '../components/CambiarEstadoVoluntarioModal.vue';
import { useAuthStore } from '../stores/auth.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import type { EstadoPeriodo, TipoVinculacion, Voluntario } from '../types/voluntario';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const voluntarioStore = useVoluntarioStore();

const bannerMessage = ref<string | null>(null);

const modalOpen = ref<boolean>(false);
const modalMode = ref<EstadoModalMode>('estado');
const modalTarget = ref<Voluntario | null>(null);
const savingModal = ref<boolean>(false);
const modalErrorMessage = ref<string | null>(null);

async function applyFilters(): Promise<void> {
  await voluntarioStore.fetchVoluntarios({
    q: voluntarioStore.searchQuery,
    tipoVinculacion: voluntarioStore.filterTipoVinculacion,
    estado: voluntarioStore.filterEstado,
  });
}

async function clearFilters(): Promise<void> {
  voluntarioStore.resetFilters();
  await voluntarioStore.fetchVoluntarios({});
}

function getEstadoBadgeClass(estado: EstadoPeriodo | null): string {
  if (estado === 'Activo') return 'status-pill--active';
  if (estado === 'Finalizado') return 'status-pill--finished';
  return 'status-pill--inactive';
}

function getTipoBadgeClass(tipo: TipoVinculacion): string {
  return tipo === 'Pasante' ? 'tipo-pill--pasante' : 'tipo-pill--voluntario';
}

function isDocCompleta(vol: Voluntario): boolean {
  return vol.entregoCertificadoNacimiento && vol.firmoCodigoConducta;
}

function openListModal(vol: Voluntario, mode: EstadoModalMode): void {
  modalTarget.value = vol;
  modalMode.value = mode;
  modalErrorMessage.value = null;
  modalOpen.value = true;
}

function closeListModal(): void {
  if (savingModal.value) return;
  modalOpen.value = false;
  modalTarget.value = null;
  modalErrorMessage.value = null;
}

async function handleListModalSubmit(payload: CambiarEstadoModalSubmitPayload): Promise<void> {
  if (!modalTarget.value || savingModal.value) return;

  savingModal.value = true;
  modalErrorMessage.value = null;

  if (payload.mode === 'reactivar') {
    const updated = await voluntarioStore.reactivarVoluntario(modalTarget.value.id, {
      fechaIngreso: payload.fechaIngreso,
    });

    if (updated) {
      bannerMessage.value = `Voluntario "${updated.nombreCompleto}" reactivado e iniciado nuevo periodo.`;
      modalOpen.value = false;
      modalTarget.value = null;
      await applyFilters();
    } else {
      modalErrorMessage.value =
        voluntarioStore.errorMessage ?? 'No se pudo reactivar al voluntario.';
    }

    savingModal.value = false;
    return;
  }

  if (!payload.estado) {
    savingModal.value = false;
    return;
  }

  const updated = await voluntarioStore.updateEstadoVoluntario(modalTarget.value.id, {
    estado: payload.estado,
    fechaConclusion: payload.fechaConclusion ?? null,
  });

  if (updated) {
    bannerMessage.value =
      payload.estado === 'Finalizado'
        ? `Periodo de "${updated.nombreCompleto}" finalizado correctamente.`
        : `Estado de "${updated.nombreCompleto}" actualizado a ${payload.estado}.`;
    modalOpen.value = false;
    modalTarget.value = null;
    await applyFilters();
  } else {
    modalErrorMessage.value =
      voluntarioStore.errorMessage ?? 'No se pudo cambiar el estado del voluntario.';
  }

  savingModal.value = false;
}

onMounted(async () => {
  if (typeof route.query.created === 'string' && route.query.created.trim()) {
    bannerMessage.value = `Voluntario "${route.query.created}" registrado correctamente.`;
    await router.replace({ path: '/voluntarios' });
  } else if (typeof route.query.updated === 'string' && route.query.updated.trim()) {
    bannerMessage.value = `Información de "${route.query.updated}" actualizada correctamente.`;
    await router.replace({ path: '/voluntarios' });
  }

  await authStore.hydrateSession();
  await voluntarioStore.fetchVoluntarios();
});
</script>

<template>
  <div class="voluntarios-page amandita-backdrop">
    <main class="voluntarios-content">
      <div class="voluntarios-page-header">
        <div>
          <h1 class="voluntarios-page-header__title">Gestión de Voluntarios</h1>
          <p class="voluntarios-page-header__subtitle">
            Consulta, filtra y administra los datos, estados y periodos de voluntarios y pasantes.
          </p>
        </div>

        <RouterLink
          to="/voluntarios/nuevo"
          class="btn-amandita-primary"
          data-testid="new-voluntario-link"
        >
          + Registrar Voluntario
        </RouterLink>
      </div>

      <div v-if="bannerMessage" class="amandita-alert-success" role="status">
        {{ bannerMessage }}
      </div>

      <section class="voluntarios-filters amandita-card">
        <form class="filters-form" @submit.prevent="applyFilters">
          <div class="filters-form__field filters-form__field--search">
            <label for="searchVoluntario" class="amandita-label">
              Buscar por nombre, CI, institución o carrera
            </label>
            <input
              id="searchVoluntario"
              v-model="voluntarioStore.searchQuery"
              type="search"
              class="amandita-input"
              placeholder="Ej. Valeria Mamani, 8392014 LP, UCB..."
              data-testid="voluntarios-search-input"
              @keyup.enter="applyFilters"
            />
          </div>

          <div class="filters-form__field">
            <label for="filterTipo" class="amandita-label">Tipo de vinculación</label>
            <select
              id="filterTipo"
              v-model="voluntarioStore.filterTipoVinculacion"
              class="amandita-input"
              data-testid="voluntarios-filter-tipo"
              @change="applyFilters"
            >
              <option value="">Todos</option>
              <option value="Voluntario">Voluntario</option>
              <option value="Pasante">Pasante</option>
            </select>
          </div>

          <div class="filters-form__field">
            <label for="filterEstado" class="amandita-label">Estado del periodo</label>
            <select
              id="filterEstado"
              v-model="voluntarioStore.filterEstado"
              class="amandita-input"
              data-testid="voluntarios-filter-estado"
              @change="applyFilters"
            >
              <option value="">Todos</option>
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
              <option value="Finalizado">Finalizado</option>
            </select>
          </div>

          <div class="filters-form__actions">
            <button
              type="submit"
              class="btn-amandita-primary"
              :disabled="voluntarioStore.loading"
              data-testid="voluntarios-search-button"
            >
              Buscar
            </button>
            <button
              type="button"
              class="btn-amandita-secondary"
              :disabled="voluntarioStore.loading"
              @click="clearFilters"
            >
              Limpiar
            </button>
          </div>
        </form>
      </section>

      <section class="voluntarios-section amandita-card">
        <div class="voluntarios-section__header">
          <div>
            <h2 class="voluntarios-section__title">Nómina de Voluntarios y Pasantes</h2>
            <p class="voluntarios-section__subtitle">
              Total mostrados: {{ voluntarioStore.voluntarios.length }}
            </p>
          </div>
          <button
            type="button"
            class="btn-amandita-secondary"
            :disabled="voluntarioStore.loading"
            @click="applyFilters"
          >
            {{ voluntarioStore.loading ? 'Actualizando...' : 'Actualizar lista' }}
          </button>
        </div>

        <div v-if="voluntarioStore.errorMessage" class="amandita-alert-error" role="alert">
          {{ voluntarioStore.errorMessage }}
        </div>

        <div v-else-if="voluntarioStore.loading" class="voluntarios-empty">
          Cargando voluntarios desde Neon DB...
        </div>

        <div v-else-if="voluntarioStore.voluntarios.length === 0" class="voluntarios-empty">
          No se encontraron voluntarios con los criterios actuales.
        </div>

        <div v-else class="voluntarios-table-wrap">
          <table class="voluntarios-table" data-testid="voluntarios-table">
            <thead>
              <tr>
                <th>Nombre Completo</th>
                <th>Carnet de Identidad</th>
                <th>Celular</th>
                <th>Institución</th>
                <th>Carrera</th>
                <th>Vinculación</th>
                <th>Ingreso</th>
                <th>Estado</th>
                <th>Documentación</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="vol in voluntarioStore.voluntarios" :key="vol.id">
                <td>{{ vol.nombreCompleto }}</td>
                <td><code>{{ vol.carnetIdentidad }}</code></td>
                <td>{{ vol.celular }}</td>
                <td>{{ vol.institucion }}</td>
                <td>{{ vol.carrera }}</td>
                <td>
                  <span class="tipo-pill" :class="getTipoBadgeClass(vol.tipoVinculacion)">
                    {{ vol.tipoVinculacion }}
                  </span>
                </td>
                <td>{{ vol.fechaIngreso ?? '—' }}</td>
                <td>
                  <span
                    class="status-pill"
                    :class="getEstadoBadgeClass(vol.estadoPeriodo)"
                  >
                    {{ vol.estadoPeriodo ?? 'Sin periodo' }}
                  </span>
                </td>
                <td>
                  <span
                    class="doc-pill"
                    :class="isDocCompleta(vol) ? 'doc-pill--complete' : 'doc-pill--pending'"
                  >
                    {{ isDocCompleta(vol) ? 'Completa' : 'Pendiente' }}
                  </span>
                </td>
                <td>
                  <div class="voluntarios-table__actions">
                    <RouterLink
                      :to="`/voluntarios/${vol.id}`"
                      class="btn-table-action btn-table-action--detail"
                    >
                      Perfil
                    </RouterLink>
                    <RouterLink
                      :to="`/voluntarios/${vol.id}/editar`"
                      class="btn-table-action btn-table-action--edit"
                    >
                      Editar
                    </RouterLink>
                    <button
                      v-if="vol.estadoPeriodo !== 'Finalizado'"
                      type="button"
                      class="btn-table-action btn-table-action--state"
                      @click="openListModal(vol, 'estado')"
                    >
                      Estado
                    </button>
                    <button
                      v-else
                      type="button"
                      class="btn-table-action btn-table-action--reactivate"
                      @click="openListModal(vol, 'reactivar')"
                    >
                      Reactivar
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <CambiarEstadoVoluntarioModal
        :open="modalOpen"
        :mode="modalMode"
        :voluntario-nombre="modalTarget?.nombreCompleto ?? ''"
        :estado-actual="modalTarget?.estadoPeriodo ?? null"
        :fecha-ingreso-actual="modalTarget?.fechaIngreso ?? null"
        :fecha-conclusion-anterior="modalTarget?.fechaConclusion ?? null"
        :submitting="savingModal"
        :error-message="modalErrorMessage"
        @close="closeListModal"
        @submit="handleListModalSubmit"
      />
    </main>
  </div>
</template>

<style scoped>
.voluntarios-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.voluntarios-content {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.voluntarios-page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.voluntarios-page-header__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--text-primary);
}

.voluntarios-page-header__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.voluntarios-filters {
  padding: 1.25rem 1.5rem;
}

.filters-form {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr auto;
  gap: 1rem;
  align-items: end;
}

.filters-form__field {
  display: flex;
  flex-direction: column;
}

.filters-form__actions {
  display: flex;
  gap: 0.6rem;
}

.voluntarios-section {
  padding: 1.5rem 1.75rem;
}

.voluntarios-section__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.voluntarios-section__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
}

.voluntarios-section__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.voluntarios-empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.voluntarios-table-wrap {
  overflow-x: auto;
}

.voluntarios-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.voluntarios-table th,
.voluntarios-table td {
  padding: 0.78rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.voluntarios-table th {
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
}

.voluntarios-table tbody tr:hover {
  background-color: var(--bg-sage-tint);
}

.tipo-pill,
.status-pill,
.doc-pill {
  display: inline-block;
  padding: 0.22rem 0.68rem;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.tipo-pill--voluntario {
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
}

.tipo-pill--pasante {
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
  border: 1px solid var(--color-terracotta-accent);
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

.doc-pill--complete {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.doc-pill--pending {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.voluntarios-table__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.btn-table-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.35rem 0.72rem;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 600;
  border-radius: var(--radius-pill);
  text-decoration: none;
  cursor: pointer;
}

.btn-table-action--detail {
  color: var(--text-on-sage);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--color-sage-deep);
}

.btn-table-action--detail:hover {
  background-color: var(--color-sage-soft);
}

.btn-table-action--edit {
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
  border: 1px solid var(--color-terracotta-accent);
}

.btn-table-action--edit:hover {
  background-color: var(--color-peach-soft);
}

.btn-table-action--state {
  color: var(--text-primary);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

.btn-table-action--reactivate {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

@media (max-width: 860px) {
  .filters-form {
    grid-template-columns: 1fr;
  }
}
</style>