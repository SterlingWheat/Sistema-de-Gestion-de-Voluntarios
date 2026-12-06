<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import AppLogo from '../components/AppLogo.vue';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../stores/auth.store';
import type { Administrador } from '../types/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const administradores = ref<Administrador[]>([]);
const loadingAdmins = ref<boolean>(false);
const adminsError = ref<string | null>(null);
const bannerMessage = ref<string | null>(null);
const togglingId = ref<number | null>(null);

async function loadAdministradores(): Promise<void> {
  loadingAdmins.value = true;
  adminsError.value = null;
  try {
    const response = await authService.listAdmins();
    administradores.value = response.administradores;
  } catch (error) {
    adminsError.value =
      error instanceof Error
        ? error.message
        : 'No se pudo cargar la nómina de administradores.';
  } finally {
    loadingAdmins.value = false;
  }
}

async function handleToggleStatus(target: Administrador): Promise<void> {
  if (togglingId.value !== null) return;
  if (authStore.admin?.id === target.id && target.activo) return;

  togglingId.value = target.id;
  adminsError.value = null;
  bannerMessage.value = null;

  const updated = await authStore.updateAdminStatus(target.id, !target.activo);

  if (updated) {
    administradores.value = administradores.value.map((item) =>
      item.id === updated.id ? updated : item
    );
    bannerMessage.value = updated.activo
      ? `Administrador "${updated.nombreCompleto}" reactivado correctamente.`
      : `Administrador "${updated.nombreCompleto}" desactivado correctamente.`;
  } else if (authStore.errorMessage) {
    adminsError.value = authStore.errorMessage;
  }

  togglingId.value = null;
}

async function handleLogout(): Promise<void> {
  await authStore.logout();
  await router.push('/login');
}

onMounted(async () => {
  if (typeof route.query.created === 'string' && route.query.created.trim()) {
    bannerMessage.value = `Administrador "${route.query.created}" registrado correctamente.`;
    await router.replace({ path: '/dashboard' });
  } else if (typeof route.query.updated === 'string' && route.query.updated.trim()) {
    bannerMessage.value = `Administrador "${route.query.updated}" actualizado correctamente.`;
    await router.replace({ path: '/dashboard' });
  }

  await authStore.hydrateSession();
  await loadAdministradores();
});
</script>

<template>
  <div class="dashboard-page amandita-backdrop">
    <header class="dashboard-topbar">
      <div class="dashboard-topbar__brand">
        <AppLogo :compact="true" :show-motto="false" />
        <div class="dashboard-topbar__titles">
          <span class="dashboard-topbar__eyebrow">Comedor Comunitario</span>
          <h1 class="dashboard-topbar__title">Panel de Administración</h1>
        </div>
      </div>

      <div class="dashboard-topbar__actions">
        <div class="dashboard-admin-pill" data-testid="admin-session-info">
          <span class="dashboard-admin-pill__name">{{ authStore.adminDisplayName }}</span>
          <span v-if="authStore.adminCargo" class="dashboard-admin-pill__cargo">
            {{ authStore.adminCargo }}
          </span>
        </div>

        <RouterLink to="/administradores/nuevo" class="btn-amandita-primary">
          + Registrar Administrador
        </RouterLink>

        <button
          type="button"
          class="btn-amandita-secondary"
          :disabled="authStore.loading"
          data-testid="logout-button"
          @click="handleLogout"
        >
          {{ authStore.loading ? 'Saliendo...' : 'Cerrar Sesión' }}
        </button>
      </div>
    </header>

    <div class="amandita-wave-divider dashboard-divider" aria-hidden="true"></div>

    <main class="dashboard-content">
      <section class="dashboard-welcome amandita-card">
        <h2 class="dashboard-welcome__heading">
          Bienvenido, {{ authStore.adminDisplayName }}
        </h2>
        <div class="dashboard-badge">
          Cargo: {{ authStore.adminCargo || 'Administrador' }}
        </div>
      </section>

      <div v-if="bannerMessage" class="amandita-alert-success" role="status">
        {{ bannerMessage }}
      </div>

      <section class="dashboard-section amandita-card">
        <div class="dashboard-section__header">
          <div>
            <h2 class="dashboard-section__title">Administradores del Sistema</h2>
            <p class="dashboard-section__subtitle">
              El campo de cargo es informativo y no modifica los permisos del sistema.
            </p>
          </div>
          <button
            type="button"
            class="btn-amandita-secondary"
            :disabled="loadingAdmins"
            @click="loadAdministradores"
          >
            {{ loadingAdmins ? 'Actualizando...' : 'Actualizar lista' }}
          </button>
        </div>

        <div v-if="adminsError" class="amandita-alert-error" role="alert">
          {{ adminsError }}
        </div>

        <div v-else-if="loadingAdmins" class="dashboard-empty">
          Cargando administradores desde Neon DB...
        </div>

        <div v-else-if="administradores.length === 0" class="dashboard-empty">
          No hay administradores registrados todavía.
        </div>

        <div v-else class="dashboard-table-wrap">
          <table class="dashboard-table">
            <thead>
              <tr>
                <th>Nombre Completo</th>
                <th>Carnet de Identidad</th>
                <th>Celular</th>
                <th>Usuario</th>
                <th>Cargo (Informativo)</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="admin in administradores"
                :key="admin.id"
                :class="{ 'dashboard-table__row--inactive': !admin.activo }"
              >
                <td>{{ admin.nombreCompleto }}</td>
                <td>{{ admin.carnetIdentidad }}</td>
                <td>{{ admin.celular }}</td>
                <td><code>{{ admin.usuario }}</code></td>
                <td>{{ admin.cargo }}</td>
                <td>
                  <span
                    class="status-pill"
                    :class="admin.activo ? 'status-pill--active' : 'status-pill--inactive'"
                  >
                    {{ admin.activo ? 'Activo' : 'Inactivo' }}
                  </span>
                </td>
                <td>
                  <div class="dashboard-table__actions">
                    <RouterLink
                      :to="`/administradores/${admin.id}/editar`"
                      class="btn-table-action btn-table-action--edit"
                    >
                      Editar
                    </RouterLink>
                    <button
                      type="button"
                      class="btn-table-action"
                      :class="
                        admin.activo
                          ? 'btn-table-action--deactivate'
                          : 'btn-table-action--activate'
                      "
                      :disabled="
                        togglingId === admin.id ||
                        (authStore.admin?.id === admin.id && admin.activo)
                      "
                      :title="
                        authStore.admin?.id === admin.id && admin.activo
                          ? 'No puedes desactivar tu propia cuenta en sesión'
                          : undefined
                      "
                      @click="handleToggleStatus(admin)"
                    >
                      {{
                        togglingId === admin.id
                          ? 'Procesando...'
                          : admin.activo
                            ? 'Desactivar'
                            : 'Activar'
                      }}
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
.dashboard-page {
  padding-bottom: 3rem;
}

.dashboard-topbar {
  max-width: 1140px;
  margin: 0 auto;
  padding: 1.15rem 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.dashboard-topbar__brand {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.dashboard-topbar__titles {
  display: flex;
  flex-direction: column;
}

.dashboard-topbar__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1.2px;
  color: var(--text-muted);
}

.dashboard-topbar__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.35rem;
  color: var(--text-primary);
}

.dashboard-topbar__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.dashboard-admin-pill {
  display: flex;
  flex-direction: column;
  padding: 0.4rem 0.9rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.dashboard-admin-pill__name {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--text-primary);
}

.dashboard-admin-pill__cargo {
  font-size: 0.76rem;
  color: var(--text-secondary);
}

.dashboard-divider {
  max-width: 1140px;
  margin: 0 auto 1.5rem;
}

.dashboard-content {
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.dashboard-welcome {
  padding: 1.5rem 1.75rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.dashboard-welcome__heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.45rem;
}

.dashboard-badge {
  padding: 0.45rem 0.95rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
}

.dashboard-section {
  padding: 1.5rem 1.75rem;
}

.dashboard-section__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.dashboard-section__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
}

.dashboard-section__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.dashboard-empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.dashboard-table-wrap {
  overflow-x: auto;
}

.dashboard-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.92rem;
}

.dashboard-table th,
.dashboard-table td {
  padding: 0.8rem 0.9rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.dashboard-table th {
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
}

.dashboard-table tbody tr:hover {
  background-color: var(--bg-sage-tint);
}

.dashboard-table__row--inactive {
  opacity: 0.7;
}

.status-pill {
  display: inline-block;
  padding: 0.22rem 0.68rem;
  font-size: 0.78rem;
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

.dashboard-table__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.btn-table-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.35rem 0.75rem;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 600;
  border-radius: var(--radius-pill);
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--transition-fast), opacity var(--transition-fast);
}

.btn-table-action:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-table-action--edit {
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
  border: 1px solid var(--color-terracotta-accent);
}

.btn-table-action--edit:hover {
  background-color: var(--color-peach-soft);
}

.btn-table-action--deactivate {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.btn-table-action--deactivate:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--status-error-bg) 80%, #d97757);
}

.btn-table-action--activate {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.btn-table-action--activate:hover:not(:disabled) {
  background-color: var(--color-sage-soft);
}
</style>