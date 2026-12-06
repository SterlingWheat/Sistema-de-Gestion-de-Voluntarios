<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppLogo from '../components/AppLogo.vue';
import { useAuthStore } from '../stores/auth.store';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();

const usuario = ref('');
const password = ref('');
const showPassword = ref(false);

const canSubmit = computed<boolean>(() => {
  return usuario.value.trim().length > 0 && password.value.length > 0 && !authStore.loading;
});

async function handleSubmit(): Promise<void> {
  if (!canSubmit.value) return;

  const ok = await authStore.login({
    usuario: usuario.value.trim(),
    password: password.value,
  });

  if (ok) {
    const redirectTarget =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/dashboard';
    await router.push(redirectTarget);
  }
}
</script>

<template>
  <main class="login-page amandita-backdrop">
    <!-- Ondas orgánicas decorativas superiores e inferiores -->
    <svg
      class="login-page__wave-top"
      viewBox="0 0 1440 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0,0 L1440,0 L1440,70 C1180,145 920,20 620,95 C360,155 160,85 0,120 Z"
        fill="var(--color-peach-soft)"
        fill-opacity="0.55"
      />
    </svg>

    <section class="login-container">
      <article class="login-card amandita-card">
        <header class="login-card__header">
          <AppLogo :show-motto="true" />
          <div class="amandita-wave-divider login-card__divider" aria-hidden="true"></div>
          <h1 class="login-card__title">Gestión de Voluntarios</h1>
          <p class="login-card__subtitle">
            Acceso exclusivo para personal administrador autorizado
          </p>
        </header>

        <form class="login-form" novalidate @submit.prevent="handleSubmit">
          <div
            v-if="authStore.errorMessage"
            class="amandita-alert-error"
            role="alert"
            data-testid="login-error"
          >
            {{ authStore.errorMessage }}
          </div>

          <div class="login-form__field">
            <label for="usuario" class="amandita-label">Usuario</label>
            <input
              id="usuario"
              v-model="usuario"
              type="text"
              class="amandita-input"
              placeholder="Ingresa tu usuario de administrador"
              autocomplete="username"
              :disabled="authStore.loading"
              required
            />
          </div>

          <div class="login-form__field">
            <label for="password" class="amandita-label">Contraseña</label>
            <div class="login-form__password-wrap">
              <input
                id="password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                class="amandita-input login-form__password-input"
                placeholder="••••••••"
                autocomplete="current-password"
                :disabled="authStore.loading"
                required
              />
              <button
                type="button"
                class="login-form__toggle-pass"
                :disabled="authStore.loading"
                :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? 'Ocultar' : 'Ver' }}
              </button>
            </div>
          </div>

          <button
            type="submit"
            class="btn-amandita-primary login-form__submit"
            :disabled="!canSubmit"
            data-testid="login-submit"
          >
            <span v-if="authStore.loading" class="login-form__spinner" aria-hidden="true"></span>
            <span>{{ authStore.loading ? 'Verificando acceso...' : 'Iniciar Sesión' }}</span>
          </button>

          <p v-if="authStore.loading" class="login-form__coldstart-hint">
            Conectando con la base de datos institucional, esto puede tardar unos segundos...
          </p>
        </form>

        <footer class="login-card__footer">
          <p>
            ¿Necesitas una cuenta de administrador? Solicita su creación a un coordinador con
            sesión activa.
          </p>
        </footer>
      </article>
    </section>

    <svg
      class="login-page__wave-bottom"
      viewBox="0 0 1440 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0,110 C280,35 540,150 860,80 C1120,25 1300,95 1440,65 L1440,160 L0,160 Z"
        fill="var(--color-sage-soft)"
        fill-opacity="0.55"
      />
      <path
        d="M720,160 C920,105 1180,145 1440,95 L1440,160 Z"
        fill="var(--color-sage-deep)"
        fill-opacity="0.45"
      />
    </svg>
  </main>
</template>

<style scoped>
.login-page {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem 1rem;
  overflow: hidden;
}

.login-page__wave-top,
.login-page__wave-bottom {
  position: fixed;
  left: 0;
  width: 100%;
  height: 130px;
  pointer-events: none;
  z-index: 0;
}

.login-page__wave-top {
  top: 0;
}

.login-page__wave-bottom {
  bottom: 0;
}

.login-container {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 450px;
}

.login-card {
  padding: 2.25rem 2rem 1.85rem;
  background: linear-gradient(
    180deg,
    var(--bg-surface-elevated) 0%,
    var(--bg-surface) 100%
  );
}

.login-card__header {
  text-align: center;
  margin-bottom: 1.4rem;
}

.login-card__divider {
  margin: 1rem 0 0.85rem;
}

.login-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text-primary);
}

.login-card__subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
}

.login-form__password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.login-form__password-input {
  padding-right: 4.5rem;
}

.login-form__toggle-pass {
  position: absolute;
  right: 0.65rem;
  padding: 0.25rem 0.55rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  cursor: pointer;
}

.login-form__toggle-pass:hover:not(:disabled) {
  color: var(--text-primary);
  background-color: var(--color-sage-soft);
}

.login-form__submit {
  width: 100%;
  margin-top: 0.35rem;
  padding-block: 0.85rem;
  font-size: 1rem;
}

.login-form__spinner {
  width: 16px;
  height: 16px;
  border: 2.5px solid rgba(255, 255, 255, 0.45);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.75s linear infinite;
}

.login-form__coldstart-hint {
  margin: 0;
  text-align: center;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.login-card__footer {
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px dashed var(--border-subtle);
  text-align: center;
}

.login-card__footer p {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 480px) {
  .login-card {
    padding: 1.75rem 1.35rem 1.5rem;
  }
}
</style>