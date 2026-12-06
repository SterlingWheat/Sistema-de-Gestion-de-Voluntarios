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
  return authStore.isAuthenticated && route.name !== 'login';
});

function handleUnauthorized(): void {
  authStore.forceLogout();
  if (router.currentRoute.value.name !== 'login') {
    void router.push({
      name: 'login',
      query: { redirect: router.currentRoute.value.fullPath },
    });
  }
}

onMounted(() => {
  window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  if (authStore.isAuthenticated) {
    void authStore.hydrateSession();
  }
});

onBeforeUnmount(() => {
  window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
});
</script>

<template>
  <div class="app-shell">
    <AppNavbar v-if="showNavbar" />
    <RouterView />
  </div>
</template>