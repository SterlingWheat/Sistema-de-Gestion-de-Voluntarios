<script setup lang="ts">
withDefaults(
  defineProps<{
    compact?: boolean;
    showMotto?: boolean;
  }>(),
  {
    compact: false,
    showMotto: true,
  }
);
</script>

<template>
  <div class="app-logo" :class="{ 'app-logo--compact': compact }">
    <svg
      class="app-logo__mark"
      viewBox="0 0 240 165"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Logotipo Casa Amandita del adulto mayor"
    >
      <!-- Texto arqueado superior "Casa" -->
      <defs>
        <path id="casa-arch" d="M 78,46 Q 120,24 162,46" />
      </defs>
      <text class="app-logo__casa-text" text-anchor="middle">
        <textPath href="#casa-arch" startOffset="50%">Casa</textPath>
      </text>

      <!-- Silueta de la casa con chimenea y base horizontal -->
      <path
        d="M 52 108 H 92 V 76 L 84 76 L 120 46 L 156 76 L 148 76 V 108 H 188"
        stroke="currentColor"
        stroke-width="3.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- Chimenea izquierda -->
      <path
        d="M 96 65 V 51 H 106 V 57"
        stroke="currentColor"
        stroke-width="3.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- Corazón central -->
      <path
        d="M 120 103 C 120 103 102 88 102 76 C 102 68.5 108.5 64 114.5 67.5 C 117.5 69.2 120 72.5 120 72.5 C 120 72.5 122.5 69.2 125.5 67.5 C 131.5 64 138 68.5 138 76 C 138 88 120 103 120 103 Z"
        stroke="currentColor"
        stroke-width="3.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- Nombre principal -->
      <text x="120" y="138" text-anchor="middle" class="app-logo__brand">
        Amandita
      </text>
      <text x="120" y="156" text-anchor="middle" class="app-logo__subtitle">
        d e l &nbsp; a d u l t o &nbsp; m a y o r
      </text>
    </svg>

    <div v-if="showMotto && !compact" class="app-logo__motto">
      <p class="app-logo__motto-main">Dignidad, Respeto y Amor</p>
      <p class="app-logo__motto-sub">QUE SE SIENTEN COMO EN CASA</p>
    </div>
  </div>
</template>

<style scoped>
.app-logo {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  color: #2b211a;
  user-select: none;
}

.app-logo__mark {
  width: 220px;
  height: auto;
  display: block;
}

.app-logo--compact .app-logo__mark {
  width: 145px;
}

.app-logo__casa-text {
  font-family: var(--font-sans);
  font-size: 22px;
  font-weight: 700;
  fill: currentColor;
  letter-spacing: 0.5px;
}

.app-logo__brand {
  font-family: var(--font-sans);
  font-size: 27px;
  font-weight: 600;
  fill: currentColor;
  letter-spacing: 0.4px;
}

.app-logo__subtitle {
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 400;
  fill: var(--text-secondary);
}

.app-logo__motto {
  margin-top: 0.35rem;
}

.app-logo__motto-main {
  margin: 0;
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.35rem;
  color: #2b211a;
  letter-spacing: 0.3px;
}

.app-logo__motto-sub {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 0.72rem;
  letter-spacing: 2.2px;
  color: var(--text-secondary);
}
</style>