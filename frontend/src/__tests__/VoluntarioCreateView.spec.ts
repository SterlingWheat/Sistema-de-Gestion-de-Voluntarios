import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useVoluntarioStore } from '../stores/voluntario.store';
import VoluntarioCreateView from '../views/VoluntarioCreateView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: { template: '<div>Login</div>' } },
      { path: '/voluntarios', name: 'voluntarios', component: { template: '<div>List</div>' } },
      { path: '/voluntarios/nuevo', name: 'voluntario-create', component: VoluntarioCreateView },
    ],
  });
}

describe('VoluntarioCreateView.vue', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('mantiene el botón de envío deshabilitado mientras falten campos obligatorios', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/nuevo');
    await router.isReady();

    const wrapper = mount(VoluntarioCreateView, {
      global: {
        plugins: [router],
      },
    });

    const submitButton = wrapper.get('[data-testid="voluntario-create-submit"]');
    expect((submitButton.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.get('#nombreCompleto').setValue('Valeria Andrea Mamani Quispe');
    await wrapper.get('#carnetIdentidad').setValue('8392014 LP');
    await wrapper.get('#celular').setValue('71298456');
    await wrapper.get('#institucion').setValue('Universidad Católica Boliviana');
    await wrapper.get('#carrera').setValue('Psicología');
    expect((submitButton.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.get('#tipoVinculacion').setValue('Voluntario');
    expect((submitButton.element as HTMLButtonElement).disabled).toBe(false);
  });

  it('envía los datos del formulario y redirige a /voluntarios con ?created= al registrar', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/nuevo');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const createSpy = vi
      .spyOn(voluntarioStore, 'createVoluntario')
      .mockResolvedValue({
        id: 5,
        nombreCompleto: 'Valeria Andrea Mamani Quispe',
        carnetIdentidad: '8392014 LP',
        celular: '71298456',
        institucion: 'Universidad Católica Boliviana',
        carrera: 'Psicología',
        tipoVinculacion: 'Voluntario',
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: false,
        periodoId: 1,
        fechaIngreso: '2026-03-02',
        fechaConclusion: null,
        estadoPeriodo: 'Activo',
        periodos: [
          {
            id: 1,
            voluntarioId: 5,
            fechaIngreso: '2026-03-02',
            fechaConclusion: null,
            estado: 'Activo',
          },
        ],
      });

    const wrapper = mount(VoluntarioCreateView, {
      global: {
        plugins: [router],
      },
    });

    await wrapper.get('#nombreCompleto').setValue('Valeria Andrea Mamani Quispe');
    await wrapper.get('#carnetIdentidad').setValue('8392014 LP');
    await wrapper.get('#celular').setValue('71298456');
    await wrapper.get('#institucion').setValue('Universidad Católica Boliviana');
    await wrapper.get('#carrera').setValue('Psicología');
    await wrapper.get('#tipoVinculacion').setValue('Voluntario');
    await wrapper.get('#fechaIngreso').setValue('2026-03-02');
    await wrapper.get('form').trigger('submit.prevent');
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      nombreCompleto: 'Valeria Andrea Mamani Quispe',
      carnetIdentidad: '8392014 LP',
      celular: '71298456',
      institucion: 'Universidad Católica Boliviana',
      carrera: 'Psicología',
      tipoVinculacion: 'Voluntario',
      fechaIngreso: '2026-03-02',
      fechaConclusion: null,
      entregoCertificadoNacimiento: false,
      firmoCodigoConducta: false,
    });
    expect(router.currentRoute.value.path).toBe('/voluntarios');
    expect(router.currentRoute.value.query.created).toBe('Valeria Andrea Mamani Quispe');
  });

  it('muestra el mensaje de error cuando el carnet de identidad está duplicado', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/nuevo');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'createVoluntario').mockImplementation(async () => {
      voluntarioStore.errorMessage = 'El carnet de identidad ya está registrado';
      return null;
    });

    const wrapper = mount(VoluntarioCreateView, {
      global: {
        plugins: [router],
      },
    });

    await wrapper.get('#nombreCompleto').setValue('Valeria Andrea Mamani Quispe');
    await wrapper.get('#carnetIdentidad').setValue('8392014 LP');
    await wrapper.get('#celular').setValue('71298456');
    await wrapper.get('#institucion').setValue('Universidad Católica Boliviana');
    await wrapper.get('#carrera').setValue('Psicología');
    await wrapper.get('#tipoVinculacion').setValue('Pasante');
    await wrapper.get('form').trigger('submit.prevent');
    await flushPromises();

    const alert = wrapper.get('[data-testid="voluntario-create-error"]');
    expect(alert.text()).toContain('El carnet de identidad ya está registrado');
    expect(router.currentRoute.value.path).toBe('/voluntarios/nuevo');
  });
});