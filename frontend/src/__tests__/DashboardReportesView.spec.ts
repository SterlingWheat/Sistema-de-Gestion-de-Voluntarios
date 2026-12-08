import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useDashboardStore } from '../stores/dashboard.store';
import type { DashboardKpisResponse } from '../types/dashboard';
import DashboardReportesView from '../views/DashboardReportesView.vue';

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/reportes-dashboard', name: 'dashboard-reportes', component: DashboardReportesView },
      { path: '/voluntarios', name: 'voluntarios', component: { template: '<div>Voluntarios</div>' } },
      {
        path: '/voluntarios/:id',
        name: 'voluntario-detail',
        component: { template: '<div>Detalle Voluntario</div>' },
      },
      { path: '/horarios', name: 'horarios-general', component: { template: '<div>Horarios</div>' } },
    ],
  });
}

describe('DashboardReportesView.vue', () => {
  const mockKpis: DashboardKpisResponse = {
    fechaReferencia: '2026-12-08',
    resumenVoluntarios: {
      totalRegistrados: 14,
      activos: 9,
      inactivos: 3,
      finalizados: 2,
      sinPeriodo: 0,
    },
    asistenciaDia: {
      fecha: '2026-12-08',
      totalAsistencias: 6,
      totalAusencias: 1,
      totalRegistradosDia: 7,
    },
    proximasJornadas: {
      total: 1,
      jornadas: [
        {
          voluntarioId: 1,
          nombreCompleto: 'Luis Ruben Zelaya Rivera',
          carnetIdentidad: '8194116',
          tipoVinculacion: 'Voluntario',
          diaSemana: 2,
          diaNombre: 'Martes',
          fechaProgramada: '2026-12-08',
          esHoy: true,
          horaInicio: '08:00',
          horaFin: '12:00',
          horas: 4,
        },
      ],
    },
    documentacionPendiente: {
      totalVoluntariosPendientes: 1,
      sinCopiaCarnet: 1,
      sinCodigoConducta: 0,
      voluntarios: [
        {
          voluntarioId: 2,
          nombreCompleto: 'Ricardo Tomas Camacho Montalvo',
          carnetIdentidad: '1511616',
          tipoVinculacion: 'Pasante',
          estadoPeriodo: 'Activo',
          entregoCertificadoNacimiento: false,
          firmoCodigoConducta: true,
          pendientes: ['Copia de carnet de identidad'],
        },
      ],
    },
  };

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('renderiza todos los indicadores generales, próximas jornadas y documentación pendiente', async () => {
    const router = createTestRouter();
    await router.push('/reportes-dashboard');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const dashboardStore = useDashboardStore();
    const fetchSpy = vi.spyOn(dashboardStore, 'fetchKpis').mockImplementation(async () => {
      dashboardStore.kpis = mockKpis;
      dashboardStore.fechaReferencia = mockKpis.fechaReferencia;
      return mockKpis;
    });

    const wrapper = mount(DashboardReportesView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(wrapper.get('[data-testid="kpi-total-voluntarios"]').text()).toContain('14');
    expect(wrapper.get('[data-testid="kpi-voluntarios-activos"]').text()).toContain('9');
    expect(wrapper.get('[data-testid="kpi-voluntarios-inactivos"]').text()).toContain('3');
    expect(wrapper.get('[data-testid="kpi-voluntarios-finalizados"]').text()).toContain('2');
    expect(wrapper.get('[data-testid="kpi-asistencias-dia"]').text()).toContain('6');
    expect(wrapper.get('[data-testid="kpi-ausencias-dia"]').text()).toContain('1');
    expect(wrapper.get('[data-testid="kpi-doc-pendiente"]').text()).toContain('1');
    expect(wrapper.get('[data-testid="kpi-proximas-jornadas"]').text()).toContain('1');

    expect(wrapper.get('[data-testid="proximas-jornadas-table"]').text()).toContain(
      'Luis Ruben Zelaya Rivera'
    );
    expect(wrapper.get('[data-testid="doc-pendiente-table"]').text()).toContain(
      'Ricardo Tomas Camacho Montalvo'
    );
    expect(wrapper.get('[data-testid="doc-pendiente-table"]').text()).toContain(
      'Copia de carnet de identidad'
    );
  });

  it('permite filtrar por estado y descargar reportes en Excel y PDF', async () => {
    const router = createTestRouter();
    await router.push('/reportes-dashboard');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const dashboardStore = useDashboardStore();
    vi.spyOn(dashboardStore, 'fetchKpis').mockImplementation(async () => {
      dashboardStore.kpis = mockKpis;
      return mockKpis;
    });

    const descargarSpy = vi
      .spyOn(dashboardStore, 'descargarReporteVoluntarios')
      .mockResolvedValue(true);

    const wrapper = mount(DashboardReportesView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    await wrapper.get('[data-testid="reporte-estado-select"]').setValue('Activo');
    expect(dashboardStore.filtroEstadoReporte).toBe('Activo');

    await wrapper.get('[data-testid="btn-descargar-excel"]').trigger('click');
    await flushPromises();
    expect(descargarSpy).toHaveBeenCalledWith('excel');

    await wrapper.get('[data-testid="btn-descargar-pdf"]').trigger('click');
    await flushPromises();
    expect(descargarSpy).toHaveBeenCalledWith('pdf');
  });

  it('muestra mensaje de error cuando falla la carga de indicadores', async () => {
    const router = createTestRouter();
    await router.push('/reportes-dashboard');
    await router.isReady();

    const authStore = useAuthStore();
    vi.spyOn(authStore, 'hydrateSession').mockResolvedValue(true);

    const dashboardStore = useDashboardStore();
    vi.spyOn(dashboardStore, 'fetchKpis').mockImplementation(async () => {
      dashboardStore.errorKpis = 'No se pudieron cargar los indicadores del dashboard.';
      return null;
    });

    const wrapper = mount(DashboardReportesView, {
      global: {
        plugins: [router],
      },
    });

    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.get('[role="alert"]').text()).toContain(
      'No se pudieron cargar los indicadores del dashboard.'
    );
  });
});