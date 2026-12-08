<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import AppNavbar from './components/AppNavbar.vue';
import { AUTH_UNAUTHORIZED_EVENT } from './services/api';
import { useAuthStore } from './stores/auth.store';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const showNavbar = computed<boolean>(() => {
  return authStore.isAuthenticated && route.name !== 'login' && route.path !== '/login';
});

function handleUnauthorized(): void {
  authStore.forceLogout();

  if (route.name !== 'login' && route.path !== '/login') {
    const redirectTarget =
      route.fullPath && route.fullPath !== '/login' ? route.fullPath : undefined;
    void router.push({
      name: 'login',
      ...(redirectTarget ? { query: { redirect: redirectTarget } } : {}),
    });
  }
}

onMounted(() => {
  window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
});

onBeforeUnmount(() => {
  window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
});
</script>

<template>
  <div id="app" class="app-shell">
    <AppNavbar v-if="showNavbar" />
    <RouterView />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
}
</style>