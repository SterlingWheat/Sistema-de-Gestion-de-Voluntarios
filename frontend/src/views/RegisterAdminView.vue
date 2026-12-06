<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import AppLogo from '../components/AppLogo.vue';
import { useAuthStore } from '../stores/auth.store';
import type { RegisterAdminPayload } from '../types/auth';

const router = useRouter();
const authStore = useAuthStore();

const form = reactive<RegisterAdminPayload>({
  nombreCompleto: '',
  carnetIdentidad: '',
  celular: '',
  usuario: '',
  password: '',
  cargo: '',
});

const confirmPassword = ref<string>('');
const showPassword = ref<boolean>(false);
const showConfirmPassword = ref<boolean>(false);

const hasConfirmInput = computed<boolean>(() => confirmPassword.value.length > 0);
const passwordsMatch = computed<boolean>(
  () => form.password.length > 0 && form.password === confirmPassword.value
);

const canSubmit = computed<boolean>(() => {
  return (
    form.nombreCompleto.trim().length >= 3 &&
    form.carnetIdentidad.trim().length >= 4 &&
    form.celular.trim().length >= 7 &&
    form.usuario.trim().length >= 3 &&
    form.password.length >= 8 &&
    passwordsMatch.value &&
    form.cargo.trim().length >= 2 &&
    !authStore.loading
  );
});

function getFieldError(field: keyof RegisterAdminPayload): string | null {
  const errors = authStore.fieldErrors?.[field];
  if (!errors || errors.length === 0) {
    return null;
  }
  return errors[0] ?? null;
}

async function handleSubmit(): Promise<void> {
  if (!canSubmit.value) return;

  const created = await authStore.registerAdmin({
    nombreCompleto: form.nombreCompleto.trim(),
    carnetIdentidad: form.carnetIdentidad.trim(),
    celular: form.celular.trim(),
    usuario: form.usuario.trim(),
    password: form.password,
    cargo: form.cargo.trim(),
  });

  if (created) {
    await router.push({
      path: '/dashboard',
      query: { created: created.nombreCompleto },
    });
  }
}

async function handleLogout(): Promise<void> {
  await authStore.logout();
  await router.push('/login');
}
</script>

<template>
  <div class="register-page amandita-backdrop">
    <header class="register-topbar">
      <div class="register-topbar__left">
        <AppLogo :compact="true" :show-motto="false" />
        <h1 class="register-topbar__title">Registro de Administrador</h1>
      </div>

      <div class="register-topbar__actions">
        <RouterLink to="/dashboard" class="btn-amandita-secondary">
          Volver al Panel
        </RouterLink>
        <button
          type="button"
          class="btn-amandita-secondary"
          :disabled="authStore.loading"
          @click="handleLogout"
        >
          Cerrar Sesión
        </button>
      </div>
    </header>

    <main class="register-main">
      <section class="register-card amandita-card">
        <header class="register-card__header">
          <h2 class="register-card__heading">Nueva Cuenta Administrativa</h2>
          <p class="register-card__subtitle">
            Acción protegida: solo un administrador autenticado puede registrar nuevas cuentas.
            El cargo es informativo y no otorga permisos adicionales.
          </p>
        </header>

        <div class="amandita-wave-divider register-card__divider" aria-hidden="true"></div>

        <form class="register-form" novalidate @submit.prevent="handleSubmit">
          <div v-if="authStore.errorMessage" class="amandita-alert-error" role="alert">
            {{ authStore.errorMessage }}
          </div>

          <div class="register-form__grid">
            <div class="register-form__field register-form__field--full">
              <label for="nombreCompleto" class="amandita-label">Nombre completo</label>
              <input
                id="nombreCompleto"
                v-model="form.nombreCompleto"
                type="text"
                class="amandita-input"
                placeholder="Ej. María Elena Mamani Quispe"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('nombreCompleto')" class="register-form__error">
                {{ getFieldError('nombreCompleto') }}
              </small>
            </div>

            <div class="register-form__field">
              <label for="carnetIdentidad" class="amandita-label">Carnet de identidad</label>
              <input
                id="carnetIdentidad"
                v-model="form.carnetIdentidad"
                type="text"
                class="amandita-input"
                placeholder="Ej. 4892014 LP"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('carnetIdentidad')" class="register-form__error">
                {{ getFieldError('carnetIdentidad') }}
              </small>
            </div>

            <div class="register-form__field">
              <label for="celular" class="amandita-label">Número de celular</label>
              <input
                id="celular"
                v-model="form.celular"
                type="tel"
                class="amandita-input"
                placeholder="Ej. 71234567"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('celular')" class="register-form__error">
                {{ getFieldError('celular') }}
              </small>
            </div>

            <div class="register-form__field">
              <label for="usuario" class="amandita-label">Usuario</label>
              <input
                id="usuario"
                v-model="form.usuario"
                type="text"
                class="amandita-input"
                placeholder="Ej. mmamani"
                autocomplete="off"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('usuario')" class="register-form__error">
                {{ getFieldError('usuario') }}
              </small>
            </div>

            <div class="register-form__field">
              <label for="cargo" class="amandita-label">Cargo</label>
              <input
                id="cargo"
                v-model="form.cargo"
                type="text"
                class="amandita-input"
                placeholder="Ej. Coordinadora de Voluntariado"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('cargo')" class="register-form__error">
                {{ getFieldError('cargo') }}
              </small>
            </div>

            <div class="register-form__field">
              <label for="password" class="amandita-label">Contraseña</label>
              <div class="register-form__password-wrap">
                <input
                  id="password"
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  class="amandita-input register-form__password-input"
                  placeholder="Mínimo 8 caracteres"
                  autocomplete="new-password"
                  :disabled="authStore.loading"
                  required
                />
                <button
                  type="button"
                  class="register-form__toggle-pass"
                  :disabled="authStore.loading"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? 'Ocultar' : 'Ver' }}
                </button>
              </div>
              <small v-if="getFieldError('password')" class="register-form__error">
                {{ getFieldError('password') }}
              </small>
            </div>

            <div class="register-form__field">
              <label for="confirmPassword" class="amandita-label">Confirmar contraseña</label>
              <div class="register-form__password-wrap">
                <input
                  id="confirmPassword"
                  v-model="confirmPassword"
                  :type="showConfirmPassword ? 'text' : 'password'"
                  class="amandita-input register-form__password-input"
                  :class="{
                    'register-form__input--match': hasConfirmInput && passwordsMatch,
                    'register-form__input--mismatch': hasConfirmInput && !passwordsMatch,
                  }"
                  placeholder="Repite la contraseña"
                  autocomplete="new-password"
                  :disabled="authStore.loading"
                  required
                />
                <button
                  type="button"
                  class="register-form__toggle-pass"
                  :disabled="authStore.loading"
                  @click="showConfirmPassword = !showConfirmPassword"
                >
                  {{ showConfirmPassword ? 'Ocultar' : 'Ver' }}
                </button>
              </div>
              <small
                v-if="hasConfirmInput"
                :class="passwordsMatch ? 'register-form__match' : 'register-form__error'"
                role="status"
                aria-live="polite"
              >
                {{
                  passwordsMatch
                    ? 'Las contraseñas coinciden.'
                    : 'Las contraseñas no coinciden.'
                }}
              </small>
            </div>
          </div>

          <div class="register-form__actions">
            <RouterLink to="/dashboard" class="btn-amandita-secondary">
              Cancelar
            </RouterLink>
            <button
              type="submit"
              class="btn-amandita-primary"
              :disabled="!canSubmit"
              data-testid="register-admin-submit"
            >
              {{ authStore.loading ? 'Registrando...' : 'Registrar Administrador' }}
            </button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>

<style scoped>
.register-page {
  padding-bottom: 3rem;
}

.register-topbar {
  max-width: 960px;
  margin: 0 auto;
  padding: 1.15rem 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.register-topbar__left {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.register-topbar__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.3rem;
}

.register-topbar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.register-main {
  max-width: 680px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.register-card {
  padding: 2rem;
}

.register-card__heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.4rem;
}

.register-card__subtitle {
  margin: 0.35rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.register-card__divider {
  margin: 1.25rem 0 1.5rem;
}

.register-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.15rem;
}

.register-form__field--full {
  grid-column: 1 / -1;
}

.register-form__password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.register-form__password-input {
  padding-right: 4.5rem;
}

.register-form__toggle-pass {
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

.register-form__toggle-pass:hover:not(:disabled) {
  color: var(--text-primary);
  background-color: var(--color-sage-soft);
}

.register-form__input--match {
  border-color: var(--status-success-border);
}

.register-form__input--mismatch {
  border-color: var(--status-error-border);
}

.register-form__match {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--status-success-text);
}

.register-form__error {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: var(--status-error-text);
}

.register-form__actions {
  margin-top: 1.6rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

@media (max-width: 600px) {
  .register-form__grid {
    grid-template-columns: 1fr;
  }

  .register-card {
    padding: 1.5rem 1.25rem;
  }
}
</style>