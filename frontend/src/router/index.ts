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
      return authStore.isAuthenticated ? '/inicio' : '/login';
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
    path: '/inicio',
    name: 'home',
    component: () => import('../views/HomeView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Inicio - Casa Amandita',
    },
  },
  {
    path: '/reportes-dashboard',
    name: 'dashboard-reportes',
    component: () => import('../views/DashboardReportesView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Dashboard y Reportes - Casa Amandita',
    },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Administradores - Casa Amandita',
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
    path: '/voluntarios',
    name: 'voluntarios',
    component: () => import('../views/VoluntarioListView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Gestión de Voluntarios - Casa Amandita',
    },
  },
  {
    path: '/voluntarios/nuevo',
    name: 'voluntario-create',
    component: () => import('../views/VoluntarioCreateView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Registrar Voluntario - Casa Amandita',
    },
  },
  {
    path: '/voluntarios/:id',
    name: 'voluntario-detail',
    component: () => import('../views/VoluntarioDetailView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Detalle de Voluntario - Casa Amandita',
    },
  },
  {
    path: '/voluntarios/:id/editar',
    name: 'voluntario-edit',
    component: () => import('../views/VoluntarioEditView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Editar Voluntario - Casa Amandita',
    },
  },
  {
    path: '/voluntarios/:id/horarios',
    name: 'voluntario-horarios',
    component: () => import('../views/VoluntarioHorarioEditView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Horarios del Voluntario - Casa Amandita',
    },
  },
  {
    path: '/horarios',
    name: 'horarios-general',
    component: () => import('../views/HorariosGeneralView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Vista General de Horarios - Casa Amandita',
    },
  },
  {
    path: '/asistencias',
    name: 'asistencias',
    component: () => import('../views/AsistenciaDiariaView.vue'),
    meta: {
      requiresAuth: true,
      title: 'Registro y Control de Asistencias - Casa Amandita',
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
    return { name: 'home' };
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