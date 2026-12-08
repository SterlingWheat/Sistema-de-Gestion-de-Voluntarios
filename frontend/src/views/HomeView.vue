<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import AppLogo from '../components/AppLogo.vue';
import { useAuthStore } from '../stores/auth.store';

const authStore = useAuthStore();

onMounted(async () => {
  await authStore.hydrateSession();
});
</script>

<template>
  <div class="home-page amandita-backdrop">
    <main class="home-content">
      <section class="home-hero amandita-card">
        <div class="home-hero__brand">
          <AppLogo :compact="true" :show-motto="true" />
        </div>

        <div class="home-hero__body">
          <span class="home-hero__eyebrow">Inicio</span>
          <h1 class="home-hero__title">
            Bienvenido, {{ authStore.adminDisplayName }}
          </h1>
          <p class="home-hero__subtitle">
            Sistema de gestión institucional de Casa Amandita del Adulto Mayor.
          </p>
          <div class="home-hero__meta">
            <span class="home-badge">
              Cargo: {{ authStore.adminCargo || 'Administrador' }}
            </span>
          </div>
        </div>
      </section>

      <div class="amandita-wave-divider home-divider" aria-hidden="true"></div>

      <section class="home-modules" aria-label="Módulos del sistema">
        <article class="home-module amandita-card">
          <div>
            <h2 class="home-module__title">Dashboard y Reportes</h2>
            <p class="home-module__description">
              Consulta los indicadores generales de voluntarios, asistencias del día, próximas
              jornadas y documentación pendiente, y descarga reportes en PDF o Excel.
            </p>
          </div>
          <RouterLink to="/reportes-dashboard" class="btn-amandita-primary">
            Abrir Dashboard y Reportes
          </RouterLink>
        </article>

        <article class="home-module amandita-card">
          <div>
            <h2 class="home-module__title">Voluntarios y Pasantes</h2>
            <p class="home-module__description">
              Registra nuevos voluntarios o pasantes, consulta el listado general, filtra por estado
              o vinculación, revisa fichas individuales y actualiza datos personales.
            </p>
          </div>
          <RouterLink to="/voluntarios" class="btn-amandita-primary">
            Abrir Voluntarios
          </RouterLink>
        </article>

        <article class="home-module amandita-card">
          <div>
            <h2 class="home-module__title">Gestión de Horarios</h2>
            <p class="home-module__description">
              Consulta la cuadrícula semanal de lunes a sábado, asigna o modifica jornadas
              individuales y conserva el historial de cambios.
            </p>
          </div>
          <RouterLink to="/horarios" class="btn-amandita-primary">
            Abrir Horarios
          </RouterLink>
        </article>

        <article class="home-module amandita-card">
          <div>
            <h2 class="home-module__title">Control de Asistencias</h2>
            <p class="home-module__description">
              Registra y modifica asistencias diarias (Presente o Ausente) según el horario
              asignado y consulta el historial por fecha o voluntario.
            </p>
          </div>
          <RouterLink to="/asistencias" class="btn-amandita-primary">
            Abrir Asistencias
          </RouterLink>
        </article>

        <article class="home-module amandita-card">
          <div>
            <h2 class="home-module__title">Administradores</h2>
            <p class="home-module__description">
              Administra las cuentas de acceso del sistema, crea nuevos administradores, edita sus
              datos y controla su estado activo o inactivo.
            </p>
          </div>
          <RouterLink to="/dashboard" class="btn-amandita-secondary">
            Abrir Administradores
          </RouterLink>
        </article>
      </section>
    </main>
  </div>
</template>

<style scoped>
.home-page {
  padding-top: 1.75rem;
  padding-bottom: 3rem;
}

.home-content {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.home-hero {
  padding: 2rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2rem;
}

.home-hero__brand {
  flex-shrink: 0;
}

.home-hero__body {
  flex: 1 1 320px;
}

.home-hero__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1.1px;
  color: var(--text-muted);
}

.home-hero__title {
  margin: 0.25rem 0 0;
  font-family: var(--font-display);
  font-size: 1.65rem;
  color: var(--text-primary);
}

.home-hero__subtitle {
  margin: 0.45rem 0 0;
  font-size: 0.95rem;
  color: var(--text-secondary);
}

.home-hero__meta {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.home-badge {
  display: inline-block;
  padding: 0.4rem 0.9rem;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
}

.home-divider {
  margin: 1.5rem 0;
}

.home-modules {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
}

.home-module {
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.home-module__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.25rem;
  color: var(--text-primary);
}

.home-module__description {
  margin: 0.4rem 0 0;
  font-size: 0.92rem;
  color: var(--text-secondary);
  line-height: 1.5;
}

@media (max-width: 960px) {
  .home-modules {
    grid-template-columns: 1fr;
  }

  .home-hero {
    padding: 1.5rem;
  }
}
</style>