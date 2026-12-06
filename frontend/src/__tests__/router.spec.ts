import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';

function makeRouter() {
  const testRouter = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        redirect: () => {
          const authStore = useAuthStore();
          return authStore.isAuthenticated ? '/dashboard' : '/login';
        },
      },
      {
        path: '/login',
        name: 'login',
        component: { template: '<div>Login</div>' },
        meta: { guestOnly: true },
      },
      {
        path: '/dashboard',
        name: 'dashboard',
        component: { template: '<div>Dashboard</div>' },
        meta: { requiresAuth: true },
      },
      {
        path: '/administradores/nuevo',
        name: 'register-admin',
        component: { template: '<div>Register Admin</div>' },
        meta: { requiresAuth: true },
      },
    ],
  });

  testRouter.beforeEach((to) => {
    const authStore = useAuthStore();

    if (to.meta.requiresAuth && !authStore.isAuthenticated) {
      return {
        name: 'login',
        query: { redirect: to.fullPath },
      };
    }

    if (to.meta.guestOnly && authStore.isAuthenticated) {
      return { name: 'dashboard' };
    }

    return true;
  });

  return testRouter;
}

describe('Protección de rutas (Vue Router Guards)', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('redirige a /login con parámetro redirect si se intenta acceder a /dashboard sin sesión', async () => {
    const router = makeRouter();
    await router.push('/login');
    await router.isReady();

    const authStore = useAuthStore();
    expect(authStore.isAuthenticated).toBe(false);

    await router.push('/dashboard');

    expect(router.currentRoute.value.name).toBe('login');
    expect(router.currentRoute.value.query.redirect).toBe('/dashboard');
  });

  it('redirige a /login si se intenta acceder a /administradores/nuevo sin sesión', async () => {
    const router = makeRouter();
    await router.push('/login');
    await router.isReady();

    await router.push('/administradores/nuevo');

    expect(router.currentRoute.value.name).toBe('login');
    expect(router.currentRoute.value.query.redirect).toBe('/administradores/nuevo');
  });

  it('permite navegar a /dashboard y /administradores/nuevo cuando existe un token válido en Pinia', async () => {
    const router = makeRouter();
    const authStore = useAuthStore();
    authStore.token = 'jwt-token-activo';

    await router.push('/dashboard');
    expect(router.currentRoute.value.name).toBe('dashboard');

    await router.push('/administradores/nuevo');
    expect(router.currentRoute.value.name).toBe('register-admin');
  });

  it('redirige a /dashboard si un administrador ya autenticado intenta entrar a /login', async () => {
    const router = makeRouter();
    const authStore = useAuthStore();
    authStore.token = 'jwt-token-activo';

    await router.push('/dashboard');
    expect(router.currentRoute.value.name).toBe('dashboard');

    await router.push('/login');
    expect(router.currentRoute.value.name).toBe('dashboard');
  });
});