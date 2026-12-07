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

describe('VoluntarioDetailView.vue — Perfil, Documentación y Ciclo de Estados', () => {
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

  it('muestra el horario vigente y el historial por periodo en bloques independientes con segmentación por periodo', async () => {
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

    const asignadoSection = wrapper.get('[data-testid="detail-horario-section"]');
    expect(asignadoSection.text()).toContain('Horario Semanal Asignado');
    expect(asignadoSection.text()).not.toContain('Historial de Horarios por Periodo');

    const historialSection = wrapper.get('[data-testid="detail-horario-historial"]');
    expect(historialSection.text()).toContain('Periodo 1');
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

  it('oculta acciones de edición y muestra aviso de solo lectura cuando el voluntario está Inactivo o Finalizado, y permite reactivar', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(
      mockDetallePendiente
    );
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValue(mockHorarioVacio);

    const inactiveDetail = {
      ...mockDetallePendiente,
      estadoPeriodo: 'Inactivo' as const,
      periodos: [
        {
          id: 1,
          voluntarioId: 3,
          fechaIngreso: '2026-02-15',
          fechaConclusion: null,
          estado: 'Inactivo' as const,
        },
      ],
    };

    const finalizedDetail = {
      ...mockDetallePendiente,
      fechaConclusion: '2026-08-15',
      estadoPeriodo: 'Finalizado' as const,
      periodos: [
        {
          id: 1,
          voluntarioId: 3,
          fechaIngreso: '2026-02-15',
          fechaConclusion: '2026-08-15',
          estado: 'Finalizado' as const,
        },
      ],
    };

    const reactivatedDetail = {
      ...mockDetallePendiente,
      periodoId: 2,
      fechaIngreso: '2026-09-01',
      fechaConclusion: null,
      estadoPeriodo: 'Activo' as const,
      periodos: [
        {
          id: 2,
          voluntarioId: 3,
          fechaIngreso: '2026-09-01',
          fechaConclusion: null,
          estado: 'Activo' as const,
        },
        {
          id: 1,
          voluntarioId: 3,
          fechaIngreso: '2026-02-15',
          fechaConclusion: '2026-08-15',
          estado: 'Finalizado' as const,
        },
      ],
    };

    const updateEstadoSpy = vi
      .spyOn(voluntarioStore, 'updateEstadoVoluntario')
      .mockResolvedValueOnce(inactiveDetail)
      .mockResolvedValueOnce(finalizedDetail);

    const reactivateSpy = vi
      .spyOn(voluntarioStore, 'reactivarVoluntario')
      .mockResolvedValueOnce(reactivatedDetail);

    const wrapper = mount(VoluntarioDetailView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    // Pasar a Inactivo: entra en solo lectura y oculta enlaces de edición/horarios
    await wrapper.get('[data-testid="detail-cambiar-estado-btn"]').trigger('click');
    await wrapper.get('[data-testid="estado-modal-select"]').setValue('Inactivo');
    await wrapper
      .get('[data-testid="cambiar-estado-modal"] form')
      .trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.get('[data-testid="detail-estado"]').text()).toBe('Inactivo');
    expect(wrapper.find('[data-testid="detail-readonly-notice"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="detail-edit-link"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="detail-horarios-link"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="doc-save-button"]').exists()).toBe(false);

    // Pasar a Finalizado: primer submit muestra advertencia, segundo submit confirma
    await wrapper.get('[data-testid="detail-cambiar-estado-btn"]').trigger('click');
    await wrapper.get('[data-testid="estado-modal-select"]').setValue('Finalizado');
    await wrapper.get('[data-testid="estado-modal-fecha-conclusion"]').setValue('2026-08-15');
    await wrapper
      .get('[data-testid="cambiar-estado-modal"] form')
      .trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.find('[data-testid="estado-modal-finalizar-warning"]').exists()).toBe(true);

    await wrapper
      .get('[data-testid="cambiar-estado-modal"] form')
      .trigger('submit.prevent');
    await flushPromises();

    expect(updateEstadoSpy).toHaveBeenCalledTimes(2);
    expect(wrapper.get('[data-testid="detail-estado"]').text()).toBe('Finalizado');
    expect(wrapper.find('[data-testid="detail-readonly-notice"]').exists()).toBe(true);

    // Reactivar creando un nuevo periodo
    await wrapper.get('[data-testid="detail-reactivar-btn"]').trigger('click');
    await wrapper.get('[data-testid="estado-modal-fecha-ingreso"]').setValue('2026-09-01');
    await wrapper
      .get('[data-testid="cambiar-estado-modal"] form')
      .trigger('submit.prevent');
    await flushPromises();

    expect(reactivateSpy).toHaveBeenCalledWith(3, {
      fechaIngreso: '2026-09-01',
    });
    expect(wrapper.get('[data-testid="detail-estado"]').text()).toBe('Activo');
    expect(wrapper.find('[data-testid="detail-readonly-notice"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="detail-edit-link"]').exists()).toBe(true);
    const periodosTableText = wrapper.get('[data-testid="detail-periodos-table"]').text();
    expect(periodosTableText).toContain('2026-09-01');
    expect(periodosTableText).toContain('2026-02-15');
    expect(periodosTableText).toContain('2026-08-15');
  });
});