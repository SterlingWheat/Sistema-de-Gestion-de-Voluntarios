import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CambiarEstadoVoluntarioModal from '../components/CambiarEstadoVoluntarioModal.vue';

describe('CambiarEstadoVoluntarioModal.vue', () => {
  it('no renderiza contenido cuando open es falso', () => {
    const wrapper = mount(CambiarEstadoVoluntarioModal, {
      props: {
        open: false,
        mode: 'estado',
        voluntarioNombre: 'Camila Quispe',
        estadoActual: 'Activo',
      },
    });

    expect(wrapper.find('[data-testid="cambiar-estado-modal"]').exists()).toBe(false);
  });

  it('permite cambiar a Inactivo sin requerir fecha de conclusión', async () => {
    const wrapper = mount(CambiarEstadoVoluntarioModal, {
      props: {
        open: true,
        mode: 'estado',
        voluntarioNombre: 'Camila Quispe',
        estadoActual: 'Activo',
        fechaIngresoActual: '2026-02-10',
      },
    });

    await wrapper.get('[data-testid="estado-modal-select"]').setValue('Inactivo');
    await wrapper.get('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          mode: 'estado',
          estado: 'Inactivo',
          fechaConclusion: null,
        },
      ],
    ]);
  });

  it('requiere y valida la fecha de conclusión al seleccionar Finalizado y solicita confirmación de no modificación', async () => {
    const wrapper = mount(CambiarEstadoVoluntarioModal, {
      props: {
        open: true,
        mode: 'estado',
        voluntarioNombre: 'Camila Quispe',
        estadoActual: 'Activo',
        fechaIngresoActual: '2026-02-10',
      },
    });

    await wrapper.get('[data-testid="estado-modal-select"]').setValue('Finalizado');
    await wrapper.get('[data-testid="estado-modal-fecha-conclusion"]').setValue('2026-01-15');

    const confirmBtn = wrapper.get('[data-testid="estado-modal-confirm"]');
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(true);
    expect(wrapper.find('[data-testid="estado-modal-fecha-error"]').exists()).toBe(true);

    await wrapper.get('[data-testid="estado-modal-fecha-conclusion"]').setValue('2026-08-15');
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(false);

    // Primer envío: muestra la advertencia de que la fecha no podrá modificarse
    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.find('[data-testid="estado-modal-finalizar-warning"]').exists()).toBe(true);
    expect(wrapper.emitted('submit')).toBeUndefined();

    // Segundo envío: confirma y emite submit
    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          mode: 'estado',
          estado: 'Finalizado',
          fechaConclusion: '2026-08-15',
        },
      ],
    ]);
  });

  it('permite reactivar un voluntario finalizado enviando la nueva fecha de ingreso', async () => {
    const wrapper = mount(CambiarEstadoVoluntarioModal, {
      props: {
        open: true,
        mode: 'reactivar',
        voluntarioNombre: 'Camila Quispe',
        estadoActual: 'Finalizado',
        fechaConclusionAnterior: '2025-08-15',
      },
    });

    const confirmBtn = wrapper.get('[data-testid="estado-modal-confirm"]');

    await wrapper.get('[data-testid="estado-modal-fecha-ingreso"]').setValue('2025-08-01');
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.get('[data-testid="estado-modal-fecha-ingreso"]').setValue('2026-01-05');
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(false);

    await wrapper.get('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          mode: 'reactivar',
          fechaIngreso: '2026-01-05',
        },
      ],
    ]);
  });
});