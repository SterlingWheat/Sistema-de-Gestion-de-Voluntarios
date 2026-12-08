import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HistorialObservacionesCard from '../components/HistorialObservacionesCard.vue';
import { observacionService } from '../services/observacion.service';
import type { ObservacionRegistro } from '../types/observacion';

const mockObservaciones: ObservacionRegistro[] = [
  {
    id: 1,
    voluntarioId: 10,
    nombreCompleto: 'Juan Pérez',
    carnetIdentidad: '1111111 LP',
    tipoVinculacion: 'Voluntario',
    administradorId: 2,
    administradorNombre: 'Ricardo Tomas Camacho Montalvo',
    administradorUsuario: 'Ricardo',
    fecha: '2026-12-05',
    descripcion: 'Llegó tarde a su jornada.',
    fechaCreacion: '2026-12-08 14:53:13.186497+00',
  },
  {
    id: 2,
    voluntarioId: 10,
    nombreCompleto: 'Juan Pérez',
    carnetIdentidad: '1111111 LP',
    tipoVinculacion: 'Voluntario',
    administradorId: 1,
    administradorNombre: 'Administrador',
    administradorUsuario: 'admin',
    fecha: '2026-12-06',
    descripcion: 'Solicitó modificar su horario.',
    fechaCreacion: '2026-12-08 14:54:53.784997+00',
  },
];

describe('HistorialObservacionesCard.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('carga y muestra el historial de observaciones con fecha y hora sin usuario ni decimales', async () => {
    vi.spyOn(observacionService, 'getHistorialVoluntario').mockResolvedValueOnce({
      voluntarioId: 10,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      totalObservaciones: 2,
      observaciones: mockObservaciones,
    });

    const wrapper = mount(HistorialObservacionesCard, {
      props: {
        voluntarioId: 10,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    expect(observacionService.getHistorialVoluntario).toHaveBeenCalledWith(10);
    expect(wrapper.find('[data-testid="observaciones-total-pill"]').text()).toContain('2');
    const rows = wrapper.findAll('[data-testid^="observacion-row-"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('Llegó tarde a su jornada.');
    expect(wrapper.text()).toContain('Solicitó modificar su horario.');
    expect(wrapper.text()).toContain('Ricardo Tomas Camacho Montalvo');
    expect(wrapper.text()).toContain('2026-12-08 14:53:13');
    expect(wrapper.text()).not.toContain('(Ricardo)');
    expect(wrapper.text()).not.toContain('14:53:13.186497+00');
  });

  it('muestra mensaje vacío cuando no hay observaciones registradas', async () => {
    vi.spyOn(observacionService, 'getHistorialVoluntario').mockResolvedValueOnce({
      voluntarioId: 10,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      totalObservaciones: 0,
      observaciones: [],
    });

    const wrapper = mount(HistorialObservacionesCard, {
      props: {
        voluntarioId: 10,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="observaciones-empty"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="observaciones-table"]').exists()).toBe(false);
  });

  it('emite evento create al hacer clic en + Registrar Observación', async () => {
    vi.spyOn(observacionService, 'getHistorialVoluntario').mockResolvedValueOnce({
      voluntarioId: 10,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      totalObservaciones: 0,
      observaciones: [],
    });

    const wrapper = mount(HistorialObservacionesCard, {
      props: {
        voluntarioId: 10,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    await wrapper.find('[data-testid="btn-nueva-observacion"]').trigger('click');
    expect(wrapper.emitted('create')).toHaveLength(1);
  });

  it('emite evento edit con la observación seleccionada al hacer clic en Editar', async () => {
    vi.spyOn(observacionService, 'getHistorialVoluntario').mockResolvedValueOnce({
      voluntarioId: 10,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      totalObservaciones: 1,
      observaciones: [mockObservaciones[0]!],
    });

    const wrapper = mount(HistorialObservacionesCard, {
      props: {
        voluntarioId: 10,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    await wrapper.find('[data-testid="btn-editar-observacion"]').trigger('click');
    expect(wrapper.emitted('edit')).toHaveLength(1);
    expect(wrapper.emitted('edit')?.[0]).toEqual([mockObservaciones[0]]);
  });

  it('abre modal de confirmación antes de eliminar y elimina al confirmar', async () => {
    vi.spyOn(observacionService, 'getHistorialVoluntario').mockResolvedValueOnce({
      voluntarioId: 10,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      totalObservaciones: 1,
      observaciones: [mockObservaciones[0]!],
    });

    const deleteSpy = vi.spyOn(observacionService, 'eliminarObservacion').mockResolvedValueOnce({
      message: 'Observación eliminada correctamente',
      observacion: mockObservaciones[0]!,
    });

    const wrapper = mount(HistorialObservacionesCard, {
      props: {
        voluntarioId: 10,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    await wrapper.find('[data-testid="btn-eliminar-observacion"]').trigger('click');
    expect(wrapper.find('[data-testid="obs-delete-modal"]').exists()).toBe(true);
    expect(deleteSpy).not.toHaveBeenCalled();

    await wrapper.find('[data-testid="obs-delete-confirm"]').trigger('click');
    await flushPromises();

    expect(deleteSpy).toHaveBeenCalledWith(1);
    expect(wrapper.find('[data-testid="obs-delete-modal"]').exists()).toBe(false);
    expect(wrapper.emitted('deleted')).toHaveLength(1);
    expect(wrapper.find('[data-testid="observaciones-empty"]').exists()).toBe(true);
  });

  it('cierra el modal de confirmación sin eliminar al hacer clic en Cancelar', async () => {
    vi.spyOn(observacionService, 'getHistorialVoluntario').mockResolvedValueOnce({
      voluntarioId: 10,
      nombreCompleto: 'Juan Pérez',
      carnetIdentidad: '1111111 LP',
      totalObservaciones: 1,
      observaciones: [mockObservaciones[0]!],
    });

    const deleteSpy = vi.spyOn(observacionService, 'eliminarObservacion');

    const wrapper = mount(HistorialObservacionesCard, {
      props: {
        voluntarioId: 10,
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await flushPromises();

    await wrapper.find('[data-testid="btn-eliminar-observacion"]').trigger('click');
    expect(wrapper.find('[data-testid="obs-delete-modal"]').exists()).toBe(true);

    await wrapper.find('[data-testid="obs-delete-cancel"]').trigger('click');
    expect(wrapper.find('[data-testid="obs-delete-modal"]').exists()).toBe(false);
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(wrapper.findAll('[data-testid^="observacion-row-"]')).toHaveLength(1);
  });
});