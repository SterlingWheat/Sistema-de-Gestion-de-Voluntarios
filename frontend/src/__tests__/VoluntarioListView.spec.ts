import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import VoluntarioListView from '../views/VoluntarioListView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: { template: '<div>Login</div>' } },
      { path: '/dashboard', name: 'dashboard', component: { template: '<div>Dashboard</div>' } },
      { path: '/voluntarios', name: 'voluntarios', component: VoluntarioListView },
      {
        path: '/voluntarios/nuevo',
        name: 'voluntario-create',
        component: { template: '<div>Create Voluntario</div>' },
      },
      {
        path: '/voluntarios/:id',
        name: 'voluntario-detail',
        component: { template: '<div>Detail Voluntario</div>' },
      },
      {
        path: '/voluntarios/:id/editar',
        name: 'voluntario-edit',
        component: { template: '<div>Edit Voluntario</div>' },
      },
    ],
  });
}

describe('VoluntarioListView.vue', () => {
  const mockVoluntarios = [
    {
      id: 1,
      nombreCompleto: 'Valeria Andrea Mamani Quispe',
      carnetIdentidad: '8392014 LP',
      celular: '71298456',
      institucion: 'Universidad Católica Boliviana',
      carrera: 'Psicología',
      tipoVinculacion: 'Voluntario' as const,
      entregoCertificadoNacimiento: true,
      firmoCodigoConducta: true,
      periodoId: 1,
      fechaIngreso: '2026-03-02',
      fechaConclusion: null,
      estadoPeriodo: 'Activo' as const,
    },
    {
      id: 2,
      nombreCompleto: 'Mateo Rojas Condori',
      carnetIdentidad: '6123456 LP',
      celular: '76543219',
      institucion: 'UMSA',
      carrera: 'Trabajo Social',
      tipoVinculacion: 'Pasante' as const,
      entregoCertificadoNacimiento: false,
      firmoCodigoConducta: true,
      periodoId: 2,
      fechaIngreso: '2026-02-10',
      fechaConclusion: '2026-07-15',
      estadoPeriodo: 'Finalizado' as const,
    },
  ];

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('carga y muestra el listado general de voluntarios al montarse', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const voluntarioStore = useVoluntarioStore();
    const fetchSpy = vi
      .spyOn(voluntarioStore, 'fetchVoluntarios')
      .mockImplementation(async () => {
        voluntarioStore.voluntarios = mockVoluntarios;
        return true;
      });

    const wrapper = mount(VoluntarioListView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const tableText = wrapper.get('[data-testid="voluntarios-table"]').text();
    expect(tableText).toContain('Valeria Andrea Mamani Quispe');
    expect(tableText).toContain('8392014 LP');
    expect(tableText).toContain('Mateo Rojas Condori');
    expect(tableText).toContain('Pasante');
    expect(tableText).toContain('Finalizado');
  });

  it('envía los parámetros de búsqueda y filtrado al buscar voluntarios', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const voluntarioStore = useVoluntarioStore();
    const fetchSpy = vi
      .spyOn(voluntarioStore, 'fetchVoluntarios')
      .mockResolvedValue(true);

    const wrapper = mount(VoluntarioListView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();
    fetchSpy.mockClear();

    await wrapper.get('[data-testid="voluntarios-search-input"]').setValue('Mateo');
    await wrapper.get('[data-testid="voluntarios-filter-tipo"]').setValue('Pasante');
    await wrapper.get('[data-testid="voluntarios-filter-estado"]').setValue('Activo');
    await wrapper.get('[data-testid="voluntarios-search-button"]').trigger('submit');
    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledWith({
      q: 'Mateo',
      tipoVinculacion: 'Pasante',
      estado: 'Activo',
    });
  });

  it('muestra mensaje de confirmación cuando llega con query ?created=', async () => {
    const router = createTestRouter();
    await router.push({ path: '/voluntarios', query: { created: 'Valeria Andrea Mamani Quispe' } });
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarios').mockResolvedValue(true);

    const wrapper = mount(VoluntarioListView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(wrapper.get('[role="status"]').text()).toContain(
      'Voluntario "Valeria Andrea Mamani Quispe" registrado correctamente.'
    );
  });

  it('permite cambiar el estado de un voluntario activo desde la tabla', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarios').mockImplementation(async () => {
      voluntarioStore.voluntarios = mockVoluntarios;
      return true;
    });

    const updateEstadoSpy = vi
      .spyOn(voluntarioStore, 'updateEstadoVoluntario')
      .mockResolvedValue({
        ...mockVoluntarios[0]!,
        estadoPeriodo: 'Inactivo',
        periodos: [
          {
            id: 1,
            voluntarioId: 1,
            fechaIngreso: '2026-03-02',
            fechaConclusion: null,
            estado: 'Inactivo',
          },
        ],
      });

    const wrapper = mount(VoluntarioListView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    const stateButtons = wrapper.findAll('.btn-table-action--state');
    expect(stateButtons.length).toBeGreaterThan(0);
    await stateButtons[0]!.trigger('click');

    await wrapper.get('[data-testid="estado-modal-select"]').setValue('Inactivo');
    await wrapper
      .get('[data-testid="cambiar-estado-modal"] form')
      .trigger('submit.prevent');
    await flushPromises();

    expect(updateEstadoSpy).toHaveBeenCalledWith(1, {
      estado: 'Inactivo',
      fechaConclusion: null,
    });
  });
});