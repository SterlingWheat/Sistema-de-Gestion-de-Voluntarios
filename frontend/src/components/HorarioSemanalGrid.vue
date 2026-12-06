<script setup lang="ts">
import { computed } from 'vue';
import type { DiaSemanaNumero, HorarioDia, HorarioGeneralItem } from '../types/horario';

const props = withDefaults(
  defineProps<{
    mode?: 'general' | 'individual';
    filas?: HorarioGeneralItem[];
    diasActivos?: HorarioDia[];
    rowTitle?: string;
    emptyMessage?: string;
  }>(),
  {
    mode: 'general',
    filas: () => [],
    diasActivos: () => [],
    rowTitle: 'Jornada Semanal Vigente',
    emptyMessage: 'No hay horarios asignados para mostrar.',
  }
);

const DIAS_SEMANA: ReadonlyArray<{ numero: DiaSemanaNumero; nombre: string }> = [
  { numero: 1, nombre: 'Lunes' },
  { numero: 2, nombre: 'Martes' },
  { numero: 3, nombre: 'Miércoles' },
  { numero: 4, nombre: 'Jueves' },
  { numero: 5, nombre: 'Viernes' },
  { numero: 6, nombre: 'Sábado' },
];

const filasNormalizadas = computed<HorarioGeneralItem[]>(() => {
  if (props.mode === 'individual') {
    return [
      {
        voluntarioId: 0,
        nombreCompleto: props.rowTitle,
        dias: props.diasActivos,
      },
    ];
  }
  return props.filas;
});

function formatRango(dias: HorarioDia[], diaSemana: DiaSemanaNumero): string {
  const encontrado = dias.find((d) => d.diaSemana === diaSemana);
  if (!encontrado) return '—';
  return `${encontrado.horaInicio}-${encontrado.horaFin}`;
}
</script>

<template>
  <div class="horario-grid-wrapper">
    <div v-if="mode === 'general' && filasNormalizadas.length === 0" class="horario-grid__empty">
      {{ emptyMessage }}
    </div>

    <div v-else class="horario-grid__table-wrap">
      <table class="horario-grid__table" data-testid="horario-semanal-grid">
        <thead>
          <tr>
            <th>{{ mode === 'general' ? 'Voluntario' : 'Jornada' }}</th>
            <th v-for="dia in DIAS_SEMANA" :key="dia.numero">
              {{ dia.nombre }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in filasNormalizadas" :key="`${fila.voluntarioId}-${fila.nombreCompleto}`">
            <td class="horario-grid__voluntario">{{ fila.nombreCompleto }}</td>
            <td
              v-for="dia in DIAS_SEMANA"
              :key="dia.numero"
              :class="{
                'horario-grid__slot--active': formatRango(fila.dias, dia.numero) !== '—',
                'horario-grid__slot--empty': formatRango(fila.dias, dia.numero) === '—',
              }"
            >
              <span
                v-if="formatRango(fila.dias, dia.numero) !== '—'"
                class="horario-grid__badge"
              >
                {{ formatRango(fila.dias, dia.numero) }}
              </span>
              <span v-else>—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.horario-grid__empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--text-secondary);
  background-color: var(--bg-sage-tint);
  border-radius: var(--radius-md);
}

.horario-grid__table-wrap {
  overflow-x: auto;
}

.horario-grid__table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.horario-grid__table th,
.horario-grid__table td {
  padding: 0.78rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.horario-grid__table th {
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--bg-peach-tint);
  white-space: nowrap;
}

.horario-grid__table tbody tr:hover {
  background-color: var(--bg-sage-tint);
}

.horario-grid__voluntario {
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.horario-grid__slot--empty {
  color: var(--text-muted);
}

.horario-grid__badge {
  display: inline-block;
  padding: 0.24rem 0.65rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-on-sage);
  background-color: var(--color-sage-soft);
  border: 1px solid var(--color-sage-deep);
  border-radius: var(--radius-pill);
  white-space: nowrap;
}
</style>