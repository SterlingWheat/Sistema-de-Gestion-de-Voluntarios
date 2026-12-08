<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import AppLogo from './AppLogo.vue';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const isHomeActive = computed<boolean>(() => route.path === '/inicio');

const isDashboardReportesActive = computed<boolean>(() => {
  return route.path === '/reportes-dashboard' || route.path.startsWith('/reportes-dashboard/');
});

const isAdminsSectionActive = computed<boolean>(() => {
  return route.path === '/dashboard' || route.path.startsWith('/administradores');
});

const isVoluntariosSectionActive = computed<boolean>(() => {
  return route.path === '/voluntarios' || route.path.startsWith('/voluntarios/');
});

const isHorariosSectionActive = computed<boolean>(() => {
  return route.path === '/horarios' || route.path.startsWith('/horarios/');
});

const isAsistenciasSectionActive = computed<boolean>(() => {
  return route.path === '/asistencias' || route.path.startsWith('/asistencias/');
});

async function handleLogout(): Promise<void> {
  await authStore.logout();
  await router.push('/login');
}
</script>

<template>
  <header class="app-navbar">
    <div class="app-navbar__container">
      <RouterLink to="/inicio" class="app-navbar__brand" aria-label="Ir a Inicio">
        <AppLogo :compact="true" :show-motto="false" />
        <div class="app-navbar__titles">
          <span class="app-navbar__eyebrow">Comedor Comunitario</span>
          <span class="app-navbar__title">Casa Amandita</span>
        </div>
      </RouterLink>

      <div class="app-navbar__right">
        <nav class="app-navbar__links" aria-label="Navegación principal">
          <RouterLink
            to="/inicio"
            class="app-navbar__link"
            :class="{ 'app-navbar__link--active': isHomeActive }"
          >
            Inicio
          </RouterLink>

          <RouterLink
            to="/reportes-dashboard"
            class="app-navbar__link"
            :class="{ 'app-navbar__link--active': isDashboardReportesActive }"
          >
            Dashboard y Reportes
          </RouterLink>

          <RouterLink
            to="/dashboard"
            class="app-navbar__link"
            :class="{ 'app-navbar__link--active': isAdminsSectionActive }"
          >
            Administradores
          </RouterLink>

          <RouterLink
            to="/voluntarios"
            class="app-navbar__link"
            :class="{ 'app-navbar__link--active': isVoluntariosSectionActive }"
          >
            Voluntarios
          </RouterLink>

          <RouterLink
            to="/horarios"
            class="app-navbar__link"
            :class="{ 'app-navbar__link--active': isHorariosSectionActive }"
          >
            Horarios
          </RouterLink>

          <RouterLink
            to="/asistencias"
            class="app-navbar__link"
            :class="{ 'app-navbar__link--active': isAsistenciasSectionActive }"
          >
            Asistencias
          </RouterLink>
        </nav>

        <div class="app-navbar__session">
          <div class="app-navbar__user" data-testid="admin-session-info">
            <span class="app-navbar__user-name">{{ authStore.adminDisplayName }}</span>
            <span v-if="authStore.adminCargo" class="app-navbar__user-cargo">
              {{ authStore.adminCargo }}
            </span>
          </div>

          <button
            type="button"
            class="btn-amandita-secondary app-navbar__logout"
            :disabled="authStore.loading"
            data-testid="logout-button"
            @click="handleLogout"
          >
            {{ authStore.loading ? 'Saliendo...' : 'Cerrar Sesión' }}
          </button>
        </div>
      </div>
    </div>
    <div class="amandita-wave-divider app-navbar__divider" aria-hidden="true"></div>
  </header>
</template>

<style scoped>
.app-navbar {
  position: sticky;
  top: 0;
  z-index: 20;
  background-color: color-mix(in srgb, var(--bg-surface-elevated) 94%, transparent);
  backdrop-filter: blur(8px);
}

.app-navbar__container {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0.75rem 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.app-navbar__brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  text-decoration: none;
  color: inherit;
  flex-shrink: 0;
}

.app-navbar__titles {
  display: flex;
  flex-direction: column;
}

.app-navbar__eyebrow {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1.1px;
  color: var(--text-muted);
}

.app-navbar__title {
  font-family: var(--font-display);
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--text-primary);
}

.app-navbar__right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 1.25rem;
  margin-left: auto;
}

.app-navbar__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.app-navbar__link {
  padding: 0.5rem 0.95rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-secondary);
  text-decoration: none;
  white-space: nowrap;
  border-radius: var(--radius-pill);
  border: 1px solid transparent;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast),
    border-color var(--transition-fast);
}

.app-navbar__link:hover {
  color: var(--text-primary);
  background-color: var(--bg-sage-tint);
}

.app-navbar__link--active {
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border-color: var(--color-sage-deep);
}

.app-navbar__session {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
}

.app-navbar__user {
  display: flex;
  flex-direction: column;
  text-align: right;
  padding: 0.35rem 0.8rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.app-navbar__user-name {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.app-navbar__user-cargo {
  font-size: 0.74rem;
  color: var(--text-secondary);
  white-space: nowrap;
}

.app-navbar__logout {
  padding: 0.45rem 0.9rem;
  font-size: 0.85rem;
  white-space: nowrap;
}

.app-navbar__divider {
  max-width: 1240px;
  margin: 0 auto;
}

@media (max-width: 1024px) {
  .app-navbar__container {
    justify-content: center;
  }

  .app-navbar__right {
    margin-left: 0;
    justify-content: center;
  }

  .app-navbar__user {
    text-align: left;
  }
}
</style>