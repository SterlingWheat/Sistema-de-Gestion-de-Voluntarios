import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAsistenciaStore } from '../stores/asistencia.store';
import { useAuthStore } from '../stores/auth.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import AsistenciaDiariaView from '../views/AsistenciaDiariaView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/asistencias', name: 'asistencias', component: AsistenciaDiariaView },
      { path: '/horarios', name: 'horarios-general', component: { template: '<div>Horarios</div>' } },
      { path: '/voluntarios', name: 'voluntarios', component: { template: '<div>Voluntarios</div>' } },
      {
        path: '/voluntarios/:id',
        name: 'voluntario-detail',
        component: { template: '<div>Detalle Voluntario</div>' },
      },
    ],
  });
}

describe('AsistenciaDiariaView.vue', () => {
  const mockHabilitados = [
    {
      voluntarioId: 1,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      tipoVinculacion: 'Voluntario' as const,
      periodoId: 1,
      fechaIngreso: '2026-01-01',
      fechaConclusion: null,
      diaSemana: 6,
      horaInicio: '08:00',
      horaFin: '12:00',
      asistenciaId: null,
      asistio: null,
      estadoAsistencia: 'Pendiente' as const,
    },
    {
      voluntarioId: 2,
      nombreCompleto: 'María López',
      carnetIdentidad: '2222222 LP',
      tipoVinculacion: 'Pasante' as const,
      periodoId: 2,
      fechaIngreso: '2026-02-01',
      fechaConclusion: null,
      diaSemana: 6,
      horaInicio: '08:00',
      horaFin: '12:00',
      asistenciaId: 11,
      asistio: false,
      estadoAsistencia: 'Ausente' as const,
    },
  ];

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('carga los voluntarios habilitados para la fecha seleccionada y permite registrar asistencia', async () => {
    const router = createTestRouter();
    await router.push('/asistencias');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarios').mockImplementation(async () => {
      voluntarioStore.voluntarios = [];
      return true;
    });

    const asistenciaStore = useAsistenciaStore();
    vi.spyOn(asistenciaStore, 'fetchAsistenciaDiaria').mockImplementation(async (fecha?: string) => {
      asistenciaStore.fechaSeleccionada = fecha ?? '2026-12-05';
      asistenciaStore.diaSemana = 6;
      asistenciaStore.esDomingo = false;
      asistenciaStore.habilitados = [...mockHabilitados];
      return true;
    });
    vi.spyOn(asistenciaStore, 'fetchAsistenciasFiltradas').mockResolvedValue(true);
    const marcarSpy = vi
      .spyOn(asistenciaStore, 'marcarAsistenciaDiaria')
      .mockImplementation(async (item, asistio) => {
        item.asistenciaId = item.asistenciaId ?? 50;
        item.asistio = asistio;
        item.estadoAsistencia = asistio ? 'Presente' : 'Ausente';
        return {
          id: item.asistenciaId,
          voluntarioId: item.voluntarioId,
          nombreCompleto: item.nombreCompleto,
          carnetIdentidad: item.carnetIdentidad,
          tipoVinculacion: item.tipoVinculacion,
          fecha: asistenciaStore.fechaSeleccionada,
          asistio,
          estadoAsistencia: asistio ? 'Presente' : 'Ausente',
          diaSemana: item.diaSemana,
          horaInicio: item.horaInicio,
          horaFin: item.horaFin,
        };
      });

    const wrapper = mount(AsistenciaDiariaView, {
      global: { plugins: [router] },
    });

    await flushPromises();

    await wrapper.get('[data-testid="asistencia-fecha-input"]').setValue('2026-12-05');
    await wrapper.get('[data-testid="asistencia-fecha-input"]').trigger('change');
    await flushPromises();

    const rowJuan = wrapper.get('[data-testid="asistencia-row-1"]');
    expect(rowJuan.text()).toContain('Juan Pérez');
    expect(rowJuan.text()).toContain('08:00-12:00');
    expect(rowJuan.get('[data-testid="asistencia-estado-badge"]').text()).toBe('Pendiente');

    await rowJuan.get('[data-testid="btn-marcar-presente"]').trigger('click');
    await flushPromises();

    expect(marcarSpy).toHaveBeenCalledWith(
      expect.objectContaining({ voluntarioId: 1 }),
      true
    );
    expect(rowJuan.get('[data-testid="asistencia-estado-badge"]').text()).toBe('Presente');
    expect(wrapper.get('[data-testid="asistencia-feedback"]').text()).toContain('Presente');
  });

  it('muestra aviso cuando la fecha seleccionada es domingo', async () => {
    const router = createTestRouter();
    await router.push('/asistencias');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarios').mockResolvedValue(true);

    const asistenciaStore = useAsistenciaStore();
    vi.spyOn(asistenciaStore, 'fetchAsistenciaDiaria').mockImplementation(async () => {
      asistenciaStore.fechaSeleccionada = '2026-12-06';
      asistenciaStore.diaSemana = 7;
      asistenciaStore.esDomingo = true;
      asistenciaStore.habilitados = [];
      return true;
    });
    vi.spyOn(asistenciaStore, 'fetchAsistenciasFiltradas').mockResolvedValue(true);

    const wrapper = mount(AsistenciaDiariaView, {
      global: { plugins: [router] },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="asistencia-domingo-notice"]').exists()).toBe(true);
  });
});