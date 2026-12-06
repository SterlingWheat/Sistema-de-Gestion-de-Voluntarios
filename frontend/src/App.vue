<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { RouterView, useRouter } from 'vue-router';
import { AUTH_UNAUTHORIZED_EVENT } from './services/api';
import { useAuthStore } from './stores/auth.store';

const router = useRouter();
const authStore = useAuthStore();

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
  <RouterView />
</template>