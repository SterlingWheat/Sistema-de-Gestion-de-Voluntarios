import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useVoluntarioStore } from '../stores/voluntario.store';
import VoluntarioDetailView from '../views/VoluntarioDetailView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/voluntarios', name: 'voluntarios', component: { template: '<div>List</div>' } },
      {
        path: '/voluntarios/:id',
        name: 'voluntario-detail',
        component: VoluntarioDetailView,
      },
      {
        path: '/voluntarios/:id/editar',
        name: 'voluntario-edit',
        component: { template: '<div>Edit</div>' },
      },
    ],
  });
}

describe('VoluntarioDetailView.vue — Perfil y Documentación', () => {
  const mockDetallePendiente = {
    id: 3,
    nombreCompleto: 'Camila Alejandra Quispe Flores',
    carnetIdentidad: '6985412 LP',
    celular: '76012345',
    institucion: 'UMSA',
    carrera: 'Trabajo Social',
    tipoVinculacion: 'Pasante' as const,
    entregoCertificadoNacimiento: false,
    firmoCodigoConducta: false,
    periodoId: 1,
    fechaIngreso: '2026-02-15',
    fechaConclusion: null,
    estadoPeriodo: 'Activo' as const,
    periodos: [
      {
        id: 1,
        voluntarioId: 3,
        fechaIngreso: '2026-02-15',
        fechaConclusion: null,
        estado: 'Activo' as const,
      },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('muestra el perfil individual y los indicadores de documentación pendiente', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(
      mockDetallePendiente
    );

    const wrapper = mount(VoluntarioDetailView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(wrapper.get('[data-testid="detail-nombre"]').text()).toBe(
      'Camila Alejandra Quispe Flores'
    );
    expect(wrapper.get('[data-testid="doc-overall-badge"]').text()).toContain(
      'Documentación Pendiente (2)'
    );
    expect(wrapper.get('[data-testid="doc-carnet-status"]').text()).toBe('Pendiente');
    expect(wrapper.get('[data-testid="doc-conducta-status"]').text()).toBe('Pendiente');
  });

  it('actualiza la documentación y muestra el indicador de documentación completa', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(
      mockDetallePendiente
    );

    const updateDocSpy = vi
      .spyOn(voluntarioStore, 'updateDocumentacion')
      .mockResolvedValueOnce({
        ...mockDetallePendiente,
        entregoCertificadoNacimiento: true,
        firmoCodigoConducta: true,
      });

    const wrapper = mount(VoluntarioDetailView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    await wrapper.get('[data-testid="doc-carnet-checkbox"]').setValue(true);
    await wrapper.get('[data-testid="doc-conducta-checkbox"]').setValue(true);
    await wrapper.get('[data-testid="doc-save-button"]').trigger('submit.prevent');
    await flushPromises();

    expect(updateDocSpy).toHaveBeenCalledWith(3, {
      entregoCertificadoNacimiento: true,
      firmoCodigoConducta: true,
    });
    expect(wrapper.get('[data-testid="doc-overall-badge"]').text()).toBe(
      'Documentación Completa'
    );
    expect(wrapper.get('[data-testid="doc-carnet-status"]').text()).toBe('Entregado');
    expect(wrapper.get('[data-testid="doc-conducta-status"]').text()).toBe('Firmado');
  });
});