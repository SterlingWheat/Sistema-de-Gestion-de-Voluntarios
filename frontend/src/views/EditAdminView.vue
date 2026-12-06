<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import AppLogo from '../components/AppLogo.vue';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../stores/auth.store';
import type { UpdateAdminPayload } from '../types/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const adminId = computed<number>(() => Number(route.params.id));

const form = reactive<UpdateAdminPayload>({
  nombreCompleto: '',
  carnetIdentidad: '',
  celular: '',
  usuario: '',
  cargo: '',
  password: '',
});

const confirmPassword = ref<string>('');
const showPassword = ref<boolean>(false);
const showConfirmPassword = ref<boolean>(false);

const adminActivo = ref<boolean>(true);
const loadingInitial = ref<boolean>(true);
const loadError = ref<string | null>(null);

const wantsPasswordChange = computed<boolean>(
  () => (form.password?.length ?? 0) > 0 || confirmPassword.value.length > 0
);
const hasConfirmInput = computed<boolean>(() => confirmPassword.value.length > 0);
const passwordsMatch = computed<boolean>(
  () => (form.password?.length ?? 0) > 0 && form.password === confirmPassword.value
);
const isPasswordValid = computed<boolean>(() => {
  if (!wantsPasswordChange.value) return true;
  return (form.password?.length ?? 0) >= 8 && passwordsMatch.value;
});

const canSubmit = computed<boolean>(() => {
  return (
    !loadingInitial.value &&
    !loadError.value &&
    form.nombreCompleto.trim().length >= 3 &&
    form.carnetIdentidad.trim().length >= 4 &&
    form.celular.trim().length >= 7 &&
    form.usuario.trim().length >= 3 &&
    form.cargo.trim().length >= 2 &&
    isPasswordValid.value &&
    !authStore.loading
  );
});

function getFieldError(field: keyof UpdateAdminPayload): string | null {
  const errors = authStore.fieldErrors?.[field];
  if (!errors || errors.length === 0) {
    return null;
  }
  return errors[0] ?? null;
}

async function loadAdminData(): Promise<void> {
  if (!Number.isInteger(adminId.value) || adminId.value <= 0) {
    loadError.value = 'Identificador de administrador inválido.';
    loadingInitial.value = false;
    return;
  }

  loadingInitial.value = true;
  loadError.value = null;
  authStore.errorMessage = null;
  authStore.fieldErrors = null;

  try {
    const response = await authService.getAdmin(adminId.value);
    form.nombreCompleto = response.admin.nombreCompleto;
    form.carnetIdentidad = response.admin.carnetIdentidad;
    form.celular = response.admin.celular;
    form.usuario = response.admin.usuario;
    form.cargo = response.admin.cargo;
    form.password = '';
    confirmPassword.value = '';
    adminActivo.value = response.admin.activo;
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : 'No se pudo cargar la información del administrador.';
  } finally {
    loadingInitial.value = false;
  }
}

async function handleSubmit(): Promise<void> {
  if (!canSubmit.value) return;

  const payload: UpdateAdminPayload = {
    nombreCompleto: form.nombreCompleto.trim(),
    carnetIdentidad: form.carnetIdentidad.trim(),
    celular: form.celular.trim(),
    usuario: form.usuario.trim(),
    cargo: form.cargo.trim(),
  };

  if (wantsPasswordChange.value && form.password) {
    payload.password = form.password;
  }

  const updated = await authStore.updateAdmin(adminId.value, payload);

  if (updated) {
    await router.push({
      path: '/dashboard',
      query: { updated: updated.nombreCompleto },
    });
  }
}

async function handleLogout(): Promise<void> {
  await authStore.logout();
  await router.push('/login');
}

onMounted(() => {
  void loadAdminData();
});
</script>

<template>
  <div class="edit-page amandita-backdrop">
    <header class="edit-topbar">
      <div class="edit-topbar__left">
        <AppLogo :compact="true" :show-motto="false" />
        <h1 class="edit-topbar__title">Editar Administrador</h1>
      </div>

      <div class="edit-topbar__actions">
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

    <main class="edit-main">
      <section class="edit-card amandita-card">
        <header class="edit-card__header">
          <div class="edit-card__heading-row">
            <h2 class="edit-card__heading">Actualizar Datos del Administrador</h2>
            <span
              v-if="!loadingInitial && !loadError"
              class="edit-status-badge"
              :class="adminActivo ? 'edit-status-badge--active' : 'edit-status-badge--inactive'"
            >
              {{ adminActivo ? 'Activo' : 'Inactivo' }}
            </span>
          </div>
          <p class="edit-card__subtitle">
            Modifica los datos personales, usuario o cargo informativo. El cargo no altera permisos.
          </p>
        </header>

        <div class="amandita-wave-divider edit-card__divider" aria-hidden="true"></div>

        <div v-if="loadingInitial" class="edit-loading">
          Cargando datos del administrador desde Neon DB...
        </div>

        <div v-else-if="loadError" class="amandita-alert-error" role="alert">
          {{ loadError }}
        </div>

        <form v-else class="edit-form" novalidate @submit.prevent="handleSubmit">
          <div v-if="authStore.errorMessage" class="amandita-alert-error" role="alert">
            {{ authStore.errorMessage }}
          </div>

          <div class="edit-form__grid">
            <div class="edit-form__field edit-form__field--full">
              <label for="nombreCompleto" class="amandita-label">Nombre completo</label>
              <input
                id="nombreCompleto"
                v-model="form.nombreCompleto"
                type="text"
                class="amandita-input"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('nombreCompleto')" class="edit-form__error">
                {{ getFieldError('nombreCompleto') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="carnetIdentidad" class="amandita-label">Carnet de identidad</label>
              <input
                id="carnetIdentidad"
                v-model="form.carnetIdentidad"
                type="text"
                class="amandita-input"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('carnetIdentidad')" class="edit-form__error">
                {{ getFieldError('carnetIdentidad') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="celular" class="amandita-label">Número de celular</label>
              <input
                id="celular"
                v-model="form.celular"
                type="tel"
                class="amandita-input"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('celular')" class="edit-form__error">
                {{ getFieldError('celular') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="usuario" class="amandita-label">Usuario</label>
              <input
                id="usuario"
                v-model="form.usuario"
                type="text"
                class="amandita-input"
                autocomplete="off"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('usuario')" class="edit-form__error">
                {{ getFieldError('usuario') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="cargo" class="amandita-label">Cargo</label>
              <input
                id="cargo"
                v-model="form.cargo"
                type="text"
                class="amandita-input"
                :disabled="authStore.loading"
                required
              />
              <small v-if="getFieldError('cargo')" class="edit-form__error">
                {{ getFieldError('cargo') }}
              </small>
            </div>

            <div class="edit-form__password-section edit-form__field--full">
              <h3 class="edit-form__password-title">Cambiar contraseña (opcional)</h3>
              <p class="edit-form__password-hint">
                Deja ambos campos en blanco si deseas conservar la contraseña actual.
              </p>
            </div>

            <div class="edit-form__field">
              <label for="password" class="amandita-label">Nueva contraseña</label>
              <div class="edit-form__password-wrap">
                <input
                  id="password"
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  class="amandita-input edit-form__password-input"
                  placeholder="Mínimo 8 caracteres"
                  autocomplete="new-password"
                  :disabled="authStore.loading"
                />
                <button
                  type="button"
                  class="edit-form__toggle-pass"
                  :disabled="authStore.loading"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? 'Ocultar' : 'Ver' }}
                </button>
              </div>
              <small
                v-if="wantsPasswordChange && (form.password?.length ?? 0) < 8"
                class="edit-form__error"
              >
                La nueva contraseña debe tener al menos 8 caracteres.
              </small>
              <small v-else-if="getFieldError('password')" class="edit-form__error">
                {{ getFieldError('password') }}
              </small>
            </div>

            <div class="edit-form__field">
              <label for="confirmPassword" class="amandita-label">
                Confirmar nueva contraseña
              </label>
              <div class="edit-form__password-wrap">
                <input
                  id="confirmPassword"
                  v-model="confirmPassword"
                  :type="showConfirmPassword ? 'text' : 'password'"
                  class="amandita-input edit-form__password-input"
                  :class="{
                    'edit-form__input--match': hasConfirmInput && passwordsMatch,
                    'edit-form__input--mismatch': hasConfirmInput && !passwordsMatch,
                  }"
                  placeholder="Repite la nueva contraseña"
                  autocomplete="new-password"
                  :disabled="authStore.loading"
                />
                <button
                  type="button"
                  class="edit-form__toggle-pass"
                  :disabled="authStore.loading"
                  @click="showConfirmPassword = !showConfirmPassword"
                >
                  {{ showConfirmPassword ? 'Ocultar' : 'Ver' }}
                </button>
              </div>
              <small
                v-if="hasConfirmInput"
                :class="passwordsMatch ? 'edit-form__match' : 'edit-form__error'"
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

          <div class="edit-form__actions">
            <RouterLink to="/dashboard" class="btn-amandita-secondary">
              Cancelar
            </RouterLink>
            <button
              type="submit"
              class="btn-amandita-primary"
              :disabled="!canSubmit"
              data-testid="edit-admin-submit"
            >
              {{ authStore.loading ? 'Guardando...' : 'Guardar Cambios' }}
            </button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>

<style scoped>
.edit-page {
  padding-bottom: 3rem;
}

.edit-topbar {
  max-width: 960px;
  margin: 0 auto;
  padding: 1.15rem 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.edit-topbar__left {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.edit-topbar__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.3rem;
}

.edit-topbar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.edit-main {
  max-width: 680px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.edit-card {
  padding: 2rem;
}

.edit-card__heading-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.edit-card__heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.4rem;
}

.edit-card__subtitle {
  margin: 0.35rem 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.edit-card__divider {
  margin: 1.25rem 0 1.5rem;
}

.edit-status-badge {
  padding: 0.3rem 0.75rem;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: var(--radius-pill);
}

.edit-status-badge--active {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.edit-status-badge--inactive {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.edit-loading {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.edit-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.15rem;
}

.edit-form__field--full {
  grid-column: 1 / -1;
}

.edit-form__password-section {
  margin-top: 0.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-subtle);
}

.edit-form__password-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  color: var(--text-primary);
}

.edit-form__password-hint {
  margin: 0.2rem 0 0;
  font-size: 0.84rem;
  color: var(--text-secondary);
}

.edit-form__password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.edit-form__password-input {
  padding-right: 4.5rem;
}

.edit-form__toggle-pass {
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

.edit-form__toggle-pass:hover:not(:disabled) {
  color: var(--text-primary);
  background-color: var(--color-sage-soft);
}

.edit-form__input--match {
  border-color: var(--status-success-border);
}

.edit-form__input--mismatch {
  border-color: var(--status-error-border);
}

.edit-form__match {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--status-success-text);
}

.edit-form__error {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: var(--status-error-text);
}

.edit-form__actions {
  margin-top: 1.6rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

@media (max-width: 600px) {
  .edit-form__grid {
    grid-template-columns: 1fr;
  }

  .edit-card {
    padding: 1.5rem 1.25rem;
  }
}
</style>