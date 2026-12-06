import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    guestOnly?: boolean;
    title?: string;
  }
}

const routes: RouteRecordRaw[] = [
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
    component: () => import('../views/LoginView.vue'),
    meta: {
      guestOnly: true,
      title: 'Iniciar Sesión - Casa Amandita',
    },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Panel Administrativo - Casa Amandita',
    },
  },
  {
    path: '/administradores/nuevo',
    name: 'register-admin',
    component: () => import('../views/RegisterAdminView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Registrar Administrador - Casa Amandita',
    },
  },
  {
    path: '/administradores/:id/editar',
    name: 'edit-admin',
    component: () => import('../views/EditAdminView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Editar Administrador - Casa Amandita',
    },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/login',
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach((to) => {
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

router.afterEach((to) => {
  if (typeof document !== 'undefined' && to.meta.title) {
    document.title = to.meta.title;
  }
});

export { router };
export default router;