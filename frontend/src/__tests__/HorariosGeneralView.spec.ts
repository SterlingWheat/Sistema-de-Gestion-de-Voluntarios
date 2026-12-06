import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useHorarioStore } from '../stores/horario.store';
import HorariosGeneralView from '../views/HorariosGeneralView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/horarios', name: 'horarios-general', component: HorariosGeneralView },
      { path: '/voluntarios', name: 'voluntarios', component: { template: '<div>Voluntarios</div>' } },
    ],
  });
}

describe('HorariosGeneralView.vue', () => {
  const mockHorariosGeneral = [
    {
      voluntarioId: 1,
      nombreCompleto: 'Juan Pérez',
      dias: [
        { diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' },
        { diaSemana: 3 as const, horaInicio: '08:00', horaFin: '12:00' },
        { diaSemana: 5 as const, horaInicio: '08:00', horaFin: '12:00' },
      ],
    },
    {
      voluntarioId: 2,
      nombreCompleto: 'María López',
      dias: [
        { diaSemana: 2 as const, horaInicio: '14:00', horaFin: '18:00' },
        { diaSemana: 4 as const, horaInicio: '14:00', horaFin: '18:00' },
        { diaSemana: 6 as const, horaInicio: '08:00', horaFin: '12:00' },
      ],
    },
  ];

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('carga y muestra la cuadrícula semanal general de lunes a sábado al montarse', async () => {
    const router = createTestRouter();
    await router.push('/horarios');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const horarioStore = useHorarioStore();
    const fetchSpy = vi
      .spyOn(horarioStore, 'fetchHorariosGeneral')
      .mockImplementation(async () => {
        horarioStore.horariosGeneral = mockHorariosGeneral;
        return true;
      });

    const wrapper = mount(HorariosGeneralView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const gridText = wrapper.get('[data-testid="horario-semanal-grid"]').text();
    expect(gridText).toContain('Juan Pérez');
    expect(gridText).toContain('María López');
    expect(gridText).toContain('08:00-12:00');
    expect(gridText).toContain('14:00-18:00');
    expect(gridText).toContain('Lunes');
    expect(gridText).toContain('Sábado');
  });

  it('permite refrescar los horarios generales al hacer clic en el botón de actualizar', async () => {
    const router = createTestRouter();
    await router.push('/horarios');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const horarioStore = useHorarioStore();
    const fetchSpy = vi.spyOn(horarioStore, 'fetchHorariosGeneral').mockResolvedValue(true);

    const wrapper = mount(HorariosGeneralView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();
    fetchSpy.mockClear();

    await wrapper.get('[data-testid="horarios-refresh-button"]').trigger('click');
    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('muestra mensaje de error si falla la carga de horarios generales', async () => {
    const router = createTestRouter();
    await router.push('/horarios');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const horarioStore = useHorarioStore();
    vi.spyOn(horarioStore, 'fetchHorariosGeneral').mockImplementation(async () => {
      horarioStore.errorMessage = 'No se pudo cargar la vista general de horarios.';
      return false;
    });

    const wrapper = mount(HorariosGeneralView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.get('[role="alert"]').text()).toContain(
      'No se pudo cargar la vista general de horarios.'
    );
  });
});