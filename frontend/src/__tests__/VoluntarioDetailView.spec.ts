import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useHorarioStore } from '../stores/horario.store';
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
      {
        path: '/voluntarios/:id/horarios',
        name: 'voluntario-horarios',
        component: { template: '<div>Horarios</div>' },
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

  const mockHorarioVacio = {
    activos: [],
    historial: [],
    historialPorPeriodo: [],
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
    const horarioStore = useHorarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(
      mockDetallePendiente
    );
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioVacio);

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

  it('muestra las versiones históricas de horario numeradas con sus fechas de vigencia en el perfil', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(
      mockDetallePendiente
    );
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce({
      activos: [{ diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' }],
      historial: [
        {
          diaSemana: 1 as const,
          horaInicio: '08:00',
          horaFin: '12:00',
          fechaDesde: '2026-05-11',
          fechaHasta: null,
          numeroVersion: 2,
          esVigente: true,
          periodoId: 1,
          fechaIngresoPeriodo: '2026-02-15',
          fechaConclusionPeriodo: null,
          estadoPeriodo: 'Activo',
        },
        {
          diaSemana: 2 as const,
          horaInicio: '14:00',
          horaFin: '18:00',
          fechaDesde: '2026-03-01',
          fechaHasta: '2026-05-10',
          numeroVersion: 1,
          esVigente: false,
          periodoId: 1,
          fechaIngresoPeriodo: '2026-02-15',
          fechaConclusionPeriodo: null,
          estadoPeriodo: 'Activo',
        },
      ],
      historialPorPeriodo: [
        {
          periodoId: 1,
          fechaIngreso: '2026-02-15',
          fechaConclusion: null,
          estado: 'Activo',
          cambios: [
            {
              diaSemana: 1 as const,
              horaInicio: '08:00',
              horaFin: '12:00',
              fechaDesde: '2026-05-11',
              fechaHasta: null,
              numeroVersion: 2,
              esVigente: true,
              periodoId: 1,
              fechaIngresoPeriodo: '2026-02-15',
              fechaConclusionPeriodo: null,
              estadoPeriodo: 'Activo',
            },
            {
              diaSemana: 2 as const,
              horaInicio: '14:00',
              horaFin: '18:00',
              fechaDesde: '2026-03-01',
              fechaHasta: '2026-05-10',
              numeroVersion: 1,
              esVigente: false,
              periodoId: 1,
              fechaIngresoPeriodo: '2026-02-15',
              fechaConclusionPeriodo: null,
              estadoPeriodo: 'Activo',
            },
          ],
          versionesHorario: [
            {
              version: 2,
              etiqueta: 'Horario 2',
              fechaDesde: '2026-05-11',
              fechaHasta: null,
              esVigente: true,
              dias: [{ diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' }],
            },
            {
              version: 1,
              etiqueta: 'Horario 1',
              fechaDesde: '2026-03-01',
              fechaHasta: '2026-05-10',
              esVigente: false,
              dias: [{ diaSemana: 2 as const, horaInicio: '14:00', horaFin: '18:00' }],
            },
          ],
        },
      ],
    });

    const wrapper = mount(VoluntarioDetailView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    const historialSection = wrapper.get('[data-testid="detail-horario-historial"]');
    expect(historialSection.text()).toContain('Horario 2');
    expect(historialSection.text()).toContain('Vigente');
    expect(historialSection.text()).toContain('Horario 1');
    expect(historialSection.text()).toContain('2026-03-01');
    expect(historialSection.text()).toContain('2026-05-10');
    expect(historialSection.text()).toContain('14:00-18:00');
  });

  it('actualiza la documentación y muestra el indicador de documentación completa', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();
    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(
      mockDetallePendiente
    );
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioVacio);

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