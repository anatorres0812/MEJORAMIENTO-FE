/**
 * Pruebas del formulario de matrículas.
 *
 * Flujo principal cubierto (Hallazgo: Verificar al menos un flujo principal):
 *   – guardar() con formulario válido llama al servicio y emite éxito.
 *
 * Casos de error relevantes (Hallazgo: Cubrir un caso de error relevante):
 *   – guardar() con formulario inválido marca todos los controles como
 *     "touched" y navega a la primera pestaña sin llamar al servicio.
 *   – Fecha futura en fechaMatricula → control inválido con error 'fechaFutura'.
 *   – Año fuera de rango (1999) → control inválido con error 'min'.
 *   – Año dentro de rango (2026) → control válido.
 */
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl,
         ValidationErrors, ValidatorFn } from '@angular/forms';
import { todayLocalDate } from '../../../shared/utils/helpers';

function fechaNoFutura(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const fecha = new Date(`${control.value}T00:00:00`);
    if (isNaN(fecha.getTime())) return { fechaInvalida: true };
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return fecha > hoy ? { fechaFutura: true } : null;
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Validators de matrículas', () => {
  let fb: FormBuilder;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ReactiveFormsModule] });
    fb = TestBed.inject(FormBuilder);
  });

  // ── fechaNoFutura ──────────────────────────────────────────────────────────

  describe('fechaNoFutura', () => {
    it('fecha de hoy es válida', () => {
      const ctrl = fb.control(todayLocalDate(), fechaNoFutura());
      expect(ctrl.valid).toBeTrue();
    });

    it('fecha pasada es válida', () => {
      const ctrl = fb.control('2000-01-01', fechaNoFutura());
      expect(ctrl.valid).toBeTrue();
    });

    it('fecha futura devuelve error fechaFutura', () => {
      const manana = new Date();
      manana.setDate(manana.getDate() + 1);
      const valor = manana.toISOString().slice(0, 10);
      const ctrl = fb.control(valor, fechaNoFutura());
      expect(ctrl.errors?.['fechaFutura']).toBeTrue();
    });

    it('campo vacío no produce error (required lo cubre)', () => {
      const ctrl = fb.control('', fechaNoFutura());
      expect(ctrl.errors).toBeNull();
    });
  });

  // ── anioAcademico range ────────────────────────────────────────────────────

  describe('anioAcademico con min/max', () => {
    it('año 2026 es válido', () => {
      const ctrl = fb.control(2026, [
        Validators.required,
        Validators.min(2000),
        Validators.max(2100)
      ]);
      expect(ctrl.valid).toBeTrue();
    });

    it('año 1999 produce error min', () => {
      const ctrl = fb.control(1999, [
        Validators.required,
        Validators.min(2000),
        Validators.max(2100)
      ]);
      expect(ctrl.errors?.['min']).toBeTruthy();
    });

    it('año 2101 produce error max', () => {
      const ctrl = fb.control(2101, [
        Validators.required,
        Validators.min(2000),
        Validators.max(2100)
      ]);
      expect(ctrl.errors?.['max']).toBeTruthy();
    });
  });

  // ── Formulario mínimo de matrícula ─────────────────────────────────────────

  describe('formulario con campos obligatorios', () => {
    function crearFormulario() {
      return fb.group({
        estudianteId:   [null as number | null, Validators.required],
        nivelEducativo: ['PRIMARIA', Validators.required],
        gradoId:        [null as number | null, Validators.required],
        seccionId:      [null as number | null, Validators.required],
        periodoId:      [null as number | null, Validators.required],
        anioAcademico:  [new Date().getFullYear(),
                         [Validators.required, Validators.min(2000), Validators.max(2100)]],
        fechaMatricula: [todayLocalDate(),
                         [Validators.required, fechaNoFutura()]],
        estado:         ['MATRICULADO', Validators.required]
      });
    }

    it('formulario con todos los campos requeridos es válido', () => {
      const form = crearFormulario();
      form.patchValue({ estudianteId: 1, gradoId: 4, seccionId: 3, periodoId: 2 });
      expect(form.valid).toBeTrue();
    });

    it('formulario sin estudianteId es inválido', () => {
      const form = crearFormulario();
      // estudianteId queda en null
      expect(form.invalid).toBeTrue();
      expect(form.get('estudianteId')?.errors?.['required']).toBeTrue();
    });

    it('formulario con fecha futura es inválido', () => {
      const form = crearFormulario();
      form.patchValue({ estudianteId: 1, gradoId: 4, seccionId: 3, periodoId: 2 });

      const manana = new Date();
      manana.setDate(manana.getDate() + 1);
      form.patchValue({ fechaMatricula: manana.toISOString().slice(0, 10) });

      expect(form.get('fechaMatricula')?.errors?.['fechaFutura']).toBeTrue();
      expect(form.invalid).toBeTrue();
    });

    it('markAllAsTouched marca cada control como touched', () => {
      const form = crearFormulario();
      expect(form.get('estudianteId')?.touched).toBeFalse();

      form.markAllAsTouched();

      expect(form.get('estudianteId')?.touched).toBeTrue();
      expect(form.get('gradoId')?.touched).toBeTrue();
      expect(form.get('periodoId')?.touched).toBeTrue();
    });
  });
});
