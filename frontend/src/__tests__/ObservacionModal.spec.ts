import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ObservacionModal from '../components/ObservacionModal.vue';
import type { ObservacionRegistro } from '../types/observacion';

const sampleObservacion: ObservacionRegistro = {
  id: 4,
  voluntarioId: 10,
  nombreCompleto: 'María López',
  carnetIdentidad: '2222222 LP',
  tipoVinculacion: 'Pasante',
  administradorId: 2,
  administradorNombre: 'Ricardo Tomas Camacho Montalvo',
  administradorUsuario: 'Ricardo',
  fecha: '2026-12-06',
  descripcion: 'Solicitó modificar su horario.',
  fechaCreacion: '2026-12-06 09:00:00+00',
};

describe('ObservacionModal.vue', () => {
  it('no renderiza cuando open es false', () => {
    const wrapper = mount(ObservacionModal, {
      props: {
        open: false,
        mode: 'create',
        voluntarioNombre: 'Juan Pérez',
      },
    });

    expect(wrapper.find('[data-testid="observacion-modal"]').exists()).toBe(false);
  });

  it('deshabilita el envío cuando la descripción está vacía y emite submit en modo creación', async () => {
    const wrapper = mount(ObservacionModal, {
      props: {
        open: true,
        mode: 'create',
        voluntarioNombre: 'Juan Pérez',
      },
    });

    expect(wrapper.find('[data-testid="observacion-modal-title"]').text()).toBe(
      'Registrar Observación'
    );

    const submitBtn = wrapper.find('[data-testid="observacion-modal-submit"]');
    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.find('[data-testid="observacion-modal-fecha"]').setValue('2026-12-05');
    await wrapper
      .find('[data-testid="observacion-modal-descripcion"]')
      .setValue('Llegó tarde a su jornada.');

    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(false);

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toHaveLength(1);
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        mode: 'create',
        observacionId: undefined,
        fecha: '2026-12-05',
        descripcion: 'Llegó tarde a su jornada.',
      },
    ]);
  });

  it('precarga fecha y descripción en modo edición y emite submit con observacionId', async () => {
    const wrapper = mount(ObservacionModal, {
      props: {
        open: true,
        mode: 'edit',
        voluntarioNombre: 'María López',
        observacion: sampleObservacion,
      },
    });

    expect(wrapper.find('[data-testid="observacion-modal-title"]').text()).toBe(
      'Editar Observación'
    );
    expect(
      (wrapper.find('[data-testid="observacion-modal-fecha"]').element as HTMLInputElement).value
    ).toBe('2026-12-06');
    expect(
      (wrapper.find('[data-testid="observacion-modal-descripcion"]').element as HTMLTextAreaElement)
        .value
    ).toBe('Solicitó modificar su horario.');

    await wrapper
      .find('[data-testid="observacion-modal-descripcion"]')
      .setValue('Solicitó modificar su horario a turnos de tarde.');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toHaveLength(1);
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        mode: 'edit',
        observacionId: 4,
        fecha: '2026-12-06',
        descripcion: 'Solicitó modificar su horario a turnos de tarde.',
      },
    ]);
  });

  it('emite close al hacer clic en cancelar o cerrar', async () => {
    const wrapper = mount(ObservacionModal, {
      props: {
        open: true,
        mode: 'create',
        voluntarioNombre: 'Juan Pérez',
      },
    });

    await wrapper.find('[data-testid="observacion-modal-cancel"]').trigger('click');
    await wrapper.find('[data-testid="observacion-modal-close"]').trigger('click');

    expect(wrapper.emitted('close')).toHaveLength(2);
  });
});