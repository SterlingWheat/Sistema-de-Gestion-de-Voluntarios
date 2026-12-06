<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import HorarioSemanalGrid from '../components/HorarioSemanalGrid.vue';
import { useAuthStore } from '../stores/auth.store';
import { useHorarioStore } from '../stores/horario.store';

const authStore = useAuthStore();
const horarioStore = useHorarioStore();

async function loadGeneral(): Promise<void> {
  await horarioStore.fetchHorariosGeneral();
}

onMounted(async () => {
  await authStore.hydrateSession();
  await loadGeneral();
});
</script>

<template>
  <div class="horarios-page amandita-backdrop">
    <main class="horarios-content">
      <header class="horarios-header">
        <div>
          <h1 class="horarios-header__title">Vista General de Horarios Semanales</h1>
          <p class="horarios-header__subtitle">
            Distribución semanal de lunes a sábado para voluntarios y pasantes con periodo activo.
          </p>
        </div>

        <div class="horarios-header__actions">
          <RouterLink to="/voluntarios" class="btn-amandita-secondary">
            Ir a Voluntarios
          </RouterLink>
          <button
            type="button"
            class="btn-amandita-primary"
            :disabled="horarioStore.loading"
            data-testid="horarios-refresh-button"
            @click="loadGeneral"
          >
            {{ horarioStore.loading ? 'Actualizando...' : 'Actualizar Horarios' }}
          </button>
        </div>
      </header>

      <section class="amandita-card horarios-card">
        <div class="horarios-card__top">
          <div>
            <h2 class="horarios-card__title">Cuadrícula Semanal (Lunes a Sábado)</h2>
            <p class="horarios-card__meta">
              Voluntarios con jornada activa: {{ horarioStore.horariosGeneral.length }}
            </p>
          </div>
        </div>

        <div v-if="horarioStore.errorMessage" class="amandita-alert-error" role="alert">
          {{ horarioStore.errorMessage }}
        </div>

        <div v-else-if="horarioStore.loading" class="horarios-loading">
          Cargando horarios semanales desde Neon DB...
        </div>

        <HorarioSemanalGrid
          v-else
          mode="general"
          :filas="horarioStore.horariosGeneral"
          empty-message="No hay voluntarios con horarios activos registrados actualmente."
        />
      </section>
    </main>
  </div>
</template>

<style scoped>
.horarios-page {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

.horarios-content {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.horarios-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.horarios-header__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--text-primary);
}

.horarios-header__subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.horarios-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.horarios-card {
  padding: 1.5rem 1.75rem;
}

.horarios-card__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.15rem;
}

.horarios-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--text-primary);
}

.horarios-card__meta {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.horarios-loading {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}
</style>