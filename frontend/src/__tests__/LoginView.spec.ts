import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import LoginView from '../views/LoginView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: LoginView },
      {
        path: '/inicio',
        name: 'home',
        component: { template: '<div>Home</div>' },
      },
      {
        path: '/dashboard',
        name: 'dashboard',
        component: { template: '<div>Dashboard</div>' },
      },
    ],
  });
}

describe('LoginView.vue', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('mantiene el botón de envío deshabilitado mientras usuario o contraseña estén vacíos', async () => {
    const router = createTestRouter();
    await router.push('/login');
    await router.isReady();

    const wrapper = mount(LoginView, {
      global: {
        plugins: [router],
      },
    });

    const submitButton = wrapper.get('[data-testid="login-submit"]');
    expect((submitButton.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.get('#usuario').setValue('admin');
    expect((submitButton.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.get('#password').setValue('Admin1234!');
    expect((submitButton.element as HTMLButtonElement).disabled).toBe(false);
  });

  it('inicia sesión correctamente y redirige a /inicio', async () => {
    const router = createTestRouter();
    await router.push('/login');
    await router.isReady();

    const authStore = useAuthStore();
    const loginSpy = vi.spyOn(authStore, 'login').mockImplementation(async () => {
      authStore.token = 'jwt-token-valido';
      authStore.admin = {
        id: 1,
        nombreCompleto: 'Administrador Principal',
        carnetIdentidad: '1234567 LP',
        celular: '70000000',
        usuario: 'admin',
        cargo: 'Coordinador General',
        activo: true,
      };
      return true;
    });

    const wrapper = mount(LoginView, {
      global: {
        plugins: [router],
      },
    });

    await wrapper.get('#usuario').setValue('admin');
    await wrapper.get('#password').setValue('Admin1234!');
    await wrapper.get('form').trigger('submit.prevent');
    await flushPromises();

    expect(loginSpy).toHaveBeenCalledWith({
      usuario: 'admin',
      password: 'Admin1234!',
    });
    expect(router.currentRoute.value.path).toBe('/inicio');
  });

  it('muestra el mensaje de error cuando las credenciales son rechazadas', async () => {
    const router = createTestRouter();
    await router.push('/login');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'login').mockImplementation(async () => {
      authStore.errorMessage = 'Credenciales inválidas';
      return false;
    });

    const wrapper = mount(LoginView, {
      global: {
        plugins: [router],
      },
    });

    await wrapper.get('#usuario').setValue('admin');
    await wrapper.get('#password').setValue('clave-incorrecta');
    await wrapper.get('form').trigger('submit.prevent');
    await flushPromises();

    const alert = wrapper.get('[data-testid="login-error"]');
    expect(alert.text()).toContain('Credenciales inválidas');
    expect(router.currentRoute.value.path).toBe('/login');
  });
});