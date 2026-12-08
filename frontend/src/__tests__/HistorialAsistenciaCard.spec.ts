import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HistorialAsistenciaCard from '../components/HistorialAsistenciaCard.vue';
import { useAsistenciaStore } from '../stores/asistencia.store';

describe('HistorialAsistenciaCard.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('carga y muestra el historial de asistencia del voluntario junto con sus métricas', async () => {
    const asistenciaStore = useAsistenciaStore();
    const fetchSpy = vi
      .spyOn(asistenciaStore, 'fetchHistorialVoluntario')
      .mockImplementation(async () => {
        asistenciaStore.historialVoluntario = {
          voluntarioId: 1,
          nombreCompleto: 'Juan Pérez',
          carnetIdentidad: '1111111 LP',
          totalRegistros: 2,
          totalPresentes: 1,
          totalAusentes: 1,
          registros: [
            {
              id: 1,
              voluntarioId: 1,
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              fecha: '2026-12-05',
              asistio: true,
              estadoAsistencia: 'Presente',
              diaSemana: 6,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
            {
              id: 2,
              voluntarioId: 1,
              nombreCompleto: 'Juan Pérez',
              carnetIdentidad: '1111111 LP',
              tipoVinculacion: 'Voluntario',
              fecha: '2026-12-04',
              asistio: false,
              estadoAsistencia: 'Ausente',
              diaSemana: 5,
              horaInicio: '08:00',
              horaFin: '12:00',
            },
          ],
        };
        return asistenciaStore.historialVoluntario;
      });

    const wrapper = mount(HistorialAsistenciaCard, {
      props: {
        voluntarioId: 1,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledWith(1, undefined);
    const statsText = wrapper.get('[data-testid="historial-asistencia-stats"]').text();
    expect(statsText).toContain('Total: 2');
    expect(statsText).toContain('Presentes: 1');
    expect(statsText).toContain('Ausentes: 1');

    const tableText = wrapper.get('[data-testid="historial-asistencia-table"]').text();
    expect(tableText).toContain('2026-12-05');
    expect(tableText).toContain('Presente');
    expect(tableText).toContain('2026-12-04');
    expect(tableText).toContain('Ausente');
  });

  it('filtra por fecha y permite limpiar el filtro', async () => {
    const asistenciaStore = useAsistenciaStore();
    const fetchSpy = vi
      .spyOn(asistenciaStore, 'fetchHistorialVoluntario')
      .mockResolvedValue({
        voluntarioId: 1,
        nombreCompleto: 'Juan Pérez',
        carnetIdentidad: '1111111 LP',
        totalRegistros: 0,
        totalPresentes: 0,
        totalAusentes: 0,
        registros: [],
      });

    const wrapper = mount(HistorialAsistenciaCard, {
      props: {
        voluntarioId: 1,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();
    fetchSpy.mockClear();

    await wrapper.get('[data-testid="historial-fecha-filter"]').setValue('2026-12-05');
    await wrapper.get('[data-testid="historial-fecha-filter"]').trigger('change');
    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledWith(1, '2026-12-05');

    await wrapper.get('[data-testid="historial-limpiar-fecha"]').trigger('click');
    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledWith(1, undefined);
  });
});