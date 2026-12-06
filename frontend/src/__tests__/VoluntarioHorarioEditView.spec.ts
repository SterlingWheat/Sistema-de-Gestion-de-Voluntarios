import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useHorarioStore } from '../stores/horario.store';
import { useVoluntarioStore } from '../stores/voluntario.store';
import VoluntarioHorarioEditView from '../views/VoluntarioHorarioEditView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/voluntarios/:id',
        name: 'voluntario-detail',
        component: { template: '<div>Detail</div>' },
      },
      {
        path: '/voluntarios/:id/horarios',
        name: 'voluntario-horarios',
        component: VoluntarioHorarioEditView,
      },
      {
        path: '/horarios',
        name: 'horarios-general',
        component: { template: '<div>Horarios General</div>' },
      },
    ],
  });
}

describe('VoluntarioHorarioEditView.vue', () => {
  const mockVoluntarioDetalle = {
    id: 3,
    nombreCompleto: 'Camila Alejandra Quispe Flores',
    carnetIdentidad: '6985412 LP',
    celular: '76012345',
    institucion: 'UMSA',
    carrera: 'Trabajo Social',
    tipoVinculacion: 'Pasante' as const,
    entregoCertificadoNacimiento: true,
    firmoCodigoConducta: true,
    periodoId: 2,
    fechaIngreso: '2026-08-01',
    fechaConclusion: null,
    estadoPeriodo: 'Activo' as const,
    periodos: [
      {
        id: 2,
        voluntarioId: 3,
        fechaIngreso: '2026-08-01',
        fechaConclusion: null,
        estado: 'Activo' as const,
      },
      {
        id: 1,
        voluntarioId: 3,
        fechaIngreso: '2026-02-15',
        fechaConclusion: '2026-06-30',
        estado: 'Finalizado' as const,
      },
    ],
  };

  const mockHorarioData = {
    activos: [{ diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' }],
    historial: [
      {
        diaSemana: 1 as const,
        horaInicio: '08:00',
        horaFin: '12:00',
        fechaDesde: '2026-10-16',
        fechaHasta: null,
        numeroVersion: 2,
        esVigente: true,
        periodoId: 2,
        fechaIngresoPeriodo: '2026-08-01',
        fechaConclusionPeriodo: null,
        estadoPeriodo: 'Activo',
      },
      {
        diaSemana: 2 as const,
        horaInicio: '14:00',
        horaFin: '18:00',
        fechaDesde: '2026-09-01',
        fechaHasta: '2026-10-15',
        numeroVersion: 1,
        esVigente: false,
        periodoId: 2,
        fechaIngresoPeriodo: '2026-08-01',
        fechaConclusionPeriodo: null,
        estadoPeriodo: 'Activo',
      },
      {
        diaSemana: 4 as const,
        horaInicio: '09:00',
        horaFin: '12:00',
        fechaDesde: '2026-03-01',
        fechaHasta: '2026-06-30',
        numeroVersion: 1,
        esVigente: false,
        periodoId: 1,
        fechaIngresoPeriodo: '2026-02-15',
        fechaConclusionPeriodo: '2026-06-30',
        estadoPeriodo: 'Finalizado',
      },
    ],
    historialPorPeriodo: [
      {
        periodoId: 2,
        fechaIngreso: '2026-08-01',
        fechaConclusion: null,
        estado: 'Activo',
        cambios: [
          {
            diaSemana: 1 as const,
            horaInicio: '08:00',
            horaFin: '12:00',
            fechaDesde: '2026-10-16',
            fechaHasta: null,
            numeroVersion: 2,
            esVigente: true,
            periodoId: 2,
            fechaIngresoPeriodo: '2026-08-01',
            fechaConclusionPeriodo: null,
            estadoPeriodo: 'Activo',
          },
          {
            diaSemana: 2 as const,
            horaInicio: '14:00',
            horaFin: '18:00',
            fechaDesde: '2026-09-01',
            fechaHasta: '2026-10-15',
            numeroVersion: 1,
            esVigente: false,
            periodoId: 2,
            fechaIngresoPeriodo: '2026-08-01',
            fechaConclusionPeriodo: null,
            estadoPeriodo: 'Activo',
          },
        ],
        versionesHorario: [
          {
            version: 2,
            etiqueta: 'Horario 2',
            fechaDesde: '2026-10-16',
            fechaHasta: null,
            esVigente: true,
            dias: [{ diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' }],
          },
          {
            version: 1,
            etiqueta: 'Horario 1',
            fechaDesde: '2026-09-01',
            fechaHasta: '2026-10-15',
            esVigente: false,
            dias: [{ diaSemana: 2 as const, horaInicio: '14:00', horaFin: '18:00' }],
          },
        ],
      },
      {
        periodoId: 1,
        fechaIngreso: '2026-02-15',
        fechaConclusion: '2026-06-30',
        estado: 'Finalizado',
        cambios: [
          {
            diaSemana: 4 as const,
            horaInicio: '09:00',
            horaFin: '12:00',
            fechaDesde: '2026-03-01',
            fechaHasta: '2026-06-30',
            numeroVersion: 1,
            esVigente: false,
            periodoId: 1,
            fechaIngresoPeriodo: '2026-02-15',
            fechaConclusionPeriodo: '2026-06-30',
            estadoPeriodo: 'Finalizado',
          },
        ],
        versionesHorario: [
          {
            version: 1,
            etiqueta: 'Horario 1',
            fechaDesde: '2026-03-01',
            fechaHasta: '2026-06-30',
            esVigente: false,
            dias: [{ diaSemana: 4 as const, horaInicio: '09:00', horaFin: '12:00' }],
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('carga el horario vigente y el historial agrupado por periodo y versiones numeradas al montarse', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3/horarios');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(mockVoluntarioDetalle);
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioData);

    const wrapper = mount(VoluntarioHorarioEditView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(wrapper.get('[data-testid="horario-voluntario-nombre"]').text()).toBe(
      'Camila Alejandra Quispe Flores'
    );
    expect(wrapper.get('[data-testid="horario-semanal-grid"]').text()).toContain('08:00-12:00');
    const historialText = wrapper.get('[data-testid="horario-historial-periodos"]').text();
    expect(historialText).toContain('Periodo 2');
    expect(historialText).toContain('Periodo 1');
    expect(historialText).toContain('Camila Alejandra Quispe Flores');
    expect(historialText).toContain('Horario 2');
    expect(historialText).toContain('Horario 1');
    expect(historialText).toContain('2026-06-30');
    expect(historialText).toContain('14:00-18:00');
    expect(historialText).toContain('09:00-12:00');
  });

  it('mantiene deshabilitado el botón de guardar si no hay cambios respecto al horario vigente o si no hay días seleccionados', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3/horarios');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(mockVoluntarioDetalle);
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioData);

    const wrapper = mount(VoluntarioHorarioEditView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    // Sin cambios respecto al horario vigente actual (Lunes 08:00-12:00)
    const saveBtn = wrapper.get('[data-testid="horario-save-button"]');
    expect((saveBtn.element as HTMLButtonElement).disabled).toBe(true);

    // Desmarcar Lunes -> sin días seleccionados
    await wrapper.get('[data-testid="horario-dia-checkbox-1"]').setValue(false);
    await flushPromises();
    expect((saveBtn.element as HTMLButtonElement).disabled).toBe(true);
  });

  it('bloquea la edición de horarios en modo de solo lectura cuando el voluntario está Inactivo o Finalizado', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3/horarios');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce({
      ...mockVoluntarioDetalle,
      estadoPeriodo: 'Inactivo',
    });
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioData);

    const wrapper = mount(VoluntarioHorarioEditView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="horario-readonly-notice"]').exists()).toBe(true);
    expect((wrapper.get('[data-testid="horario-dia-checkbox-1"]').element as HTMLInputElement).disabled).toBe(
      true
    );
    expect((wrapper.get('[data-testid="horario-save-button"]').element as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('envía los días y rangos horarios seleccionados y actualiza el estado al guardar', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3/horarios');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(mockVoluntarioDetalle);
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioData);

    const cambioGuardado = {
      diaSemana: 3 as const,
      horaInicio: '14:00',
      horaFin: '17:30',
      fechaDesde: '2026-12-06',
      fechaHasta: null,
      numeroVersion: 3,
      esVigente: true,
      periodoId: 2,
      fechaIngresoPeriodo: '2026-08-01',
      fechaConclusionPeriodo: null,
      estadoPeriodo: 'Activo',
    };

    const updateSpy = vi.spyOn(horarioStore, 'updateHorarioVoluntario').mockResolvedValueOnce({
      activos: [
        { diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' },
        { diaSemana: 3 as const, horaInicio: '14:00', horaFin: '17:30' },
      ],
      historial: [cambioGuardado, ...mockHorarioData.historial],
      historialPorPeriodo: [
        {
          periodoId: 2,
          fechaIngreso: '2026-08-01',
          fechaConclusion: null,
          estado: 'Activo',
          cambios: [cambioGuardado, ...mockHorarioData.historialPorPeriodo[0]!.cambios],
          versionesHorario: [
            {
              version: 3,
              etiqueta: 'Horario 3',
              fechaDesde: '2026-12-06',
              fechaHasta: null,
              esVigente: true,
              dias: [
                { diaSemana: 1 as const, horaInicio: '08:00', horaFin: '12:00' },
                { diaSemana: 3 as const, horaInicio: '14:00', horaFin: '17:30' },
              ],
            },
            ...mockHorarioData.historialPorPeriodo[0]!.versionesHorario,
          ],
        },
        mockHorarioData.historialPorPeriodo[1]!,
      ],
    });

    const wrapper = mount(VoluntarioHorarioEditView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    await wrapper.get('[data-testid="horario-dia-checkbox-3"]').setValue(true);
    await wrapper.get('[data-testid="horario-inicio-3"]').setValue('14:00');
    await wrapper.get('[data-testid="horario-fin-3"]').setValue('17:30');
    await wrapper.get('[data-testid="horario-save-button"]').trigger('submit.prevent');
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith(3, {
      dias: [
        { diaSemana: 1, horaInicio: '08:00', horaFin: '12:00' },
        { diaSemana: 3, horaInicio: '14:00', horaFin: '17:30' },
      ],
    });
    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(wrapper.get('[data-testid="horario-semanal-grid"]').text()).toContain('14:00-17:30');
  });

  it('deshabilita el botón de guardar si un día habilitado tiene horaInicio mayor o igual a horaFin', async () => {
    const router = createTestRouter();
    await router.push('/voluntarios/3/horarios');
    await router.isReady();

    const voluntarioStore = useVoluntarioStore();
    const horarioStore = useHorarioStore();

    vi.spyOn(voluntarioStore, 'fetchVoluntarioById').mockResolvedValueOnce(mockVoluntarioDetalle);
    vi.spyOn(horarioStore, 'fetchHorarioVoluntario').mockResolvedValueOnce(mockHorarioData);

    const wrapper = mount(VoluntarioHorarioEditView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    await wrapper.get('[data-testid="horario-inicio-1"]').setValue('15:00');
    await wrapper.get('[data-testid="horario-fin-1"]').setValue('12:00');
    await flushPromises();

    const saveBtn = wrapper.get('[data-testid="horario-save-button"]');
    expect((saveBtn.element as HTMLButtonElement).disabled).toBe(true);
  });
});