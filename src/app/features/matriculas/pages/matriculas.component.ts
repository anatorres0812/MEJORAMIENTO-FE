
import {
  Component,
  OnInit,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { concatMap, switchMap, toArray } from 'rxjs/operators';

import { MatriculasService } from '../services/matriculas.service';
import {
  Matricula,
  MatriculaForm,
  ESTADO_MATRICULA
} from '../interfaces/matricula.interface';

import { buildMatriculaForm } from '../matriculas.helpers';

import { EstudiantesService } from '../../estudiantes/services/estudiantes.service';

import { Estudiante } from '../../estudiantes/interfaces/estudiante.interface';
import { Grado, Seccion } from '../../grados/interfaces/grado.interface';
import { GradosService } from '../../grados/services/grados.service';

import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { NivelEducativo } from '../../../shared/interfaces';
import { todayLocalDate } from '../../../shared/utils/helpers';

interface SeccionOpcion {
  key: string;
  id: number;
  nombre: string;
  persistida: boolean;
}

function fechaNoFutura(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;

    const fecha = new Date(`${control.value}T00:00:00`);

    if (isNaN(fecha.getTime())) {
      return { fechaInvalida: true };
    }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    return fecha > hoy ? { fechaFutura: true } : null;
  };
}

function normalizar(valor: unknown): string {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function normalizarNivel(valor: unknown): NivelEducativo | null {
  const nivel = normalizar(valor);

  if (nivel.includes('INICIAL')) return 'INICIAL';
  if (nivel.includes('PRIMARIA')) return 'PRIMARIA';
  if (nivel.includes('SECUNDARIA')) return 'SECUNDARIA';

  return null;
}

function nivelDelGrado(grado: Grado): NivelEducativo | null {
  const nombre = normalizar(grado.nombre);

  // El backend/mapper puede etiquetar "3 años", "4 años" y "5 años"
  // como Primaria cuando no interpreta correctamente el nombre.
  if (/\b[3-5]\s*ANOS?\b/.test(nombre)) {
    return 'INICIAL';
  }

  return normalizarNivel(grado.nivel);
}

function numeroGrado(
  nombre: unknown,
  orden?: unknown,
  nivel?: NivelEducativo
): number {
  const texto = normalizar(nombre);

  // En Inicial el nombre debe identificar la edad: 3, 4 o 5 años.
  const edad = texto.match(/\b([3-5])\s*ANOS?\b/);
  if (edad) return Number(edad[1]);

  const ordinales: Array<[RegExp, number]> = [
    [/(?:^|\s)(?:PRIMERO|PRIMER|1ERO|1ER|1RO|1)(?=\s|$|°|º)/, 1],
    [/(?:^|\s)(?:SEGUNDO|2DO|2)(?=\s|$|°|º)/, 2],
    [/(?:^|\s)(?:TERCERO|TERCER|3ERO|3ER|3RO|3)(?=\s|$|°|º)/, 3],
    [/(?:^|\s)(?:CUARTO|4TO|4)(?=\s|$|°|º)/, 4],
    [/(?:^|\s)(?:QUINTO|5TO|5)(?=\s|$|°|º)/, 5],
    [/(?:^|\s)(?:SEXTO|6TO|6)(?=\s|$|°|º)/, 6]
  ];

  for (const [patron, numero] of ordinales) {
    if (patron.test(texto)) {
      // En algunos catálogos Inicial usa 1, 2 y 3 como orden interno.
      if (nivel === 'INICIAL' && numero <= 3) break;
      return numero;
    }
  }

  const numeroOrden = Number(orden);

  if (nivel === 'INICIAL') {
    return Number.isInteger(numeroOrden) && numeroOrden >= 1 && numeroOrden <= 3
      ? numeroOrden + 2
      : 0;
  }

  return Number.isInteger(numeroOrden) && numeroOrden >= 1 && numeroOrden <= 6
    ? numeroOrden
    : 0;
}

function letraSeccion(nombre: unknown): 'A' | 'B' | null {
  const texto = normalizar(nombre).replace(/^SECCION[\s_-]*/, '').trim();

  if (/^A(?:$|[\s(-])/.test(texto)) return 'A';
  if (/^B(?:$|[\s(-])/.test(texto)) return 'B';

  return null;
}

@Component({
  selector: 'app-matriculas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ConfirmDialogComponent
  ],
  template: `
    <div class="page-container">

      <div class="page-header">
        <div>
          <h2>📋 Matrículas</h2>
          <p>Registro de matrícula de estudiantes</p>
        </div>

        <button type="button" class="btn btn-primary" (click)="abrirFormulario()">
          + Nueva Matrícula
        </button>
      </div>

      @if (cargando()) {
        <div class="loading-wrap">
          <div class="spinner-md"></div>
          Cargando...
        </div>
      } @else {

        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>DNI</th>
                  <th>Estudiante</th>
                  <th>Nivel</th>
                  <th>Grado</th>
                  <th>Sección</th>
                  <th>Año</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                @for (m of matriculas(); track m.id; let i = $index) {
                  <tr>
                    <td>{{ i + 1 }}</td>
                    <td>{{ m.estudianteDni }}</td>
                    <td>
                      {{ m.estudianteApellidos }},
                      {{ m.estudianteNombres }}
                    </td>
                    <td>{{ m.nivelEducativo }}</td>
                    <td>{{ m.gradoNombre }}</td>
                    <td>{{ m.seccionNombre }}</td>
                    <td>{{ m.anioAcademico }}</td>
                    <td>{{ m.estado }}</td>
                    <td>
                      <button
                        type="button"
                        class="btn btn-outline btn-sm"
                        (click)="editarFormulario(m)"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="9" class="text-center">
                      No hay matrículas registradas.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

    </div>

    @if (modalVisible()) {
      <div class="modal-overlay">
        <div class="modal modal-lg">

          <div class="modal-header">
            <h3>
              {{ editando() ? 'Editar Matrícula' : 'Nueva Matrícula' }}
            </h3>

            <button
              type="button"
              class="btn-close-modal"
              (click)="cerrarFormulario()"
            >
              ×
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="guardar()">

            <div class="modal-body">

              <div class="tabs">
                <button
                  type="button"
                  class="tab-btn"
                  [class.active]="tab() === 'estudiante'"
                  (click)="tab.set('estudiante')"
                >
                  Datos del estudiante
                </button>

                <button
                  type="button"
                  class="tab-btn"
                  [class.active]="tab() === 'matricula'"
                  (click)="tab.set('matricula')"
                >
                  Datos de matrícula
                </button>

                <button
                  type="button"
                  class="tab-btn"
                  [class.active]="tab() === 'apoderado'"
                  (click)="tab.set('apoderado')"
                >
                  Apoderado
                </button>
              </div>

              @if (tab() === 'estudiante') {
                <div class="form-grid form-grid-2">

                  <div class="form-group" style="grid-column: 1 / -1">
                    <label for="estudianteId">Estudiante *</label>

                    <select
                      id="estudianteId"
                      class="form-control"
                      formControlName="estudianteId"
                    >
                      <option [ngValue]="null">
                        Seleccionar estudiante
                      </option>

                      @for (e of estudiantesActivos(); track e.id) {
                        <option [ngValue]="e.id">
                          {{ e.apellidos }}, {{ e.nombres }}
                          — {{ e.numeroDocumento }}
                        </option>
                      }
                    </select>

                    @if (
                      form.get('estudianteId')?.invalid &&
                      form.get('estudianteId')?.touched
                    ) {
                      <span class="form-error">
                        Seleccione un estudiante.
                      </span>
                    }
                  </div>

                  @if (estudianteSeleccionado()) {
                    <div class="info-preview">
                      <div class="info-row">
                        <span>DNI</span>
                        <strong>
                          {{ estudianteSeleccionado()?.numeroDocumento }}
                        </strong>
                      </div>

                      <div class="info-row">
                        <span>Apellidos</span>
                        <strong>
                          {{ estudianteSeleccionado()?.apellidos }}
                        </strong>
                      </div>

                      <div class="info-row">
                        <span>Nombres</span>
                        <strong>
                          {{ estudianteSeleccionado()?.nombres }}
                        </strong>
                      </div>
                    </div>
                  }

                </div>
              }

              @if (tab() === 'matricula') {
                <div class="form-grid form-grid-2">

                  <div class="form-group">
                    <label for="nivelEducativo">Nivel educativo *</label>

                    <select
                      id="nivelEducativo"
                      class="form-control"
                      formControlName="nivelEducativo"
                      (change)="onNivelChange()"
                    >
                      <option value="INICIAL">Inicial</option>
                      <option value="PRIMARIA">Primaria</option>
                      <option value="SECUNDARIA">Secundaria</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label for="gradoId">Grado *</label>

                    <select
                      id="gradoId"
                      class="form-control"
                      formControlName="gradoId"
                      (change)="onGradoChange()"
                    >
                      <option [ngValue]="null">
                        Seleccionar grado
                      </option>

                      @for (g of gradosDisponibles(); track g.id) {
                        <option [ngValue]="g.id">
                          {{ etiquetaGrado(g) }}
                        </option>
                      }
                    </select>

                    @if (
                      form.get('gradoId')?.invalid &&
                      form.get('gradoId')?.touched
                    ) {
                      <span class="form-error">
                        Seleccione un grado.
                      </span>
                    }
                  </div>

                  <div class="form-group">
                    <label for="seccionId">Sección *</label>

                    <select
                      id="seccionId"
                      class="form-control"
                      formControlName="seccionId"
                    >
                      <option [ngValue]="null">
                        Seleccionar sección
                      </option>

                      @for (s of seccionesDisponibles(); track s.key) {
                        <option [ngValue]="s.id">{{ s.nombre }}</option>
                      }
                    </select>

                    @if (
                      form.get('seccionId')?.invalid &&
                      form.get('seccionId')?.touched
                    ) {
                      <span class="form-error">
                        Seleccione una sección.
                      </span>
                    }
                  </div>

                  <div class="form-group">
                    <label for="anioAcademico">Periodo académico *</label>

                    <select
                      id="anioAcademico"
                      class="form-control"
                      formControlName="anioAcademico"
                      (change)="onAnioChange()"
                    >
                      <option [ngValue]="null">Seleccionar año</option>
                      <option [ngValue]="2026">Primer periodo — 2026</option>
                    </select>

                    @if (
                      form.get('anioAcademico')?.invalid &&
                      form.get('anioAcademico')?.touched
                    ) {
                      <span class="form-error">
                        Seleccione el Primer periodo — 2026.
                      </span>
                    }
                  </div>

                  <div class="form-group">
                    <label for="fechaMatricula">Fecha de matrícula *</label>

                    <input
                      id="fechaMatricula"
                      type="date"
                      class="form-control"
                      formControlName="fechaMatricula"
                    />

                    @if (
                      form.get('fechaMatricula')?.invalid &&
                      form.get('fechaMatricula')?.touched
                    ) {
                      <span class="form-error">
                        Ingrese una fecha válida que no sea futura.
                      </span>
                    }
                  </div>

                  <div class="form-group">
                    <label for="estado">Estado *</label>

                    <select
                      id="estado"
                      class="form-control"
                      formControlName="estado"
                    >
                      <option value="PENDIENTE">Pendiente</option>
                      <option value="MATRICULADO">Matriculado</option>
                      <option value="TRASLADADO">Trasladado</option>
                      <option value="RETIRADO">Retirado</option>
                    </select>
                  </div>

                </div>
              }

              @if (tab() === 'apoderado') {
                <div class="form-grid form-grid-2">

                  <div class="form-group">
                    <label for="dniApoderado">DNI del apoderado</label>
                    <input
                      id="dniApoderado"
                      class="form-control"
                      formControlName="dniApoderado"
                      maxlength="8"
                    />
                  </div>

                  <div class="form-group">
                    <label for="parentescoApoderado">Parentesco</label>
                    <select
                      id="parentescoApoderado"
                      class="form-control"
                      formControlName="parentescoApoderado"
                    >
                      <option value="">Seleccionar</option>
                      <option value="Padre">Padre</option>
                      <option value="Madre">Madre</option>
                      <option value="Tutor">Tutor/a</option>
                      <option value="Abuelo">Abuelo/a</option>
                      <option value="Tio">Tío/a</option>
                      <option value="Otro">Otro</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label for="nombresApoderado">Nombres</label>
                    <input
                      id="nombresApoderado"
                      class="form-control"
                      formControlName="nombresApoderado"
                    />
                  </div>

                  <div class="form-group">
                    <label for="apellidosApoderado">Apellidos</label>
                    <input
                      id="apellidosApoderado"
                      class="form-control"
                      formControlName="apellidosApoderado"
                    />
                  </div>

                  <div class="form-group">
                    <label for="telefonoApoderado">Teléfono</label>
                    <input
                      id="telefonoApoderado"
                      class="form-control"
                      formControlName="telefonoApoderado"
                      maxlength="9"
                    />
                  </div>

                </div>
              }

            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-outline"
                (click)="cerrarFormulario()"
              >
                Cancelar
              </button>

              @if (tab() !== 'estudiante') {
                <button
                  type="button"
                  class="btn btn-outline"
                  (click)="anteriorTab()"
                >
                  Anterior
                </button>
              }

              @if (tab() !== 'apoderado') {
                <button
                  type="button"
                  class="btn btn-primary"
                  (click)="siguienteTab()"
                >
                  Siguiente
                </button>
              } @else {
                <button
                  type="submit"
                  class="btn btn-primary"
                  [disabled]="guardando()"
                >
                  {{ guardando() ? 'Guardando...' : 'Guardar matrícula' }}
                </button>
              }
            </div>

          </form>
        </div>
      </div>
    }

    <app-confirm-dialog
      [visible]="confirmVisible()"
      titulo="Eliminar matrícula"
      mensaje="¿Desea eliminar esta matrícula?"
      tipo="danger"
      (confirmado)="eliminar()"
      (cancelado)="confirmVisible.set(false)"
    />
  `,
  styles: [`
    .info-preview {
      grid-column: 1 / -1;
      background: var(--bg-table-head);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
    }

    .info-row:last-child {
      border-bottom: none;
    }
  `]
})
export class MatriculasComponent implements OnInit {

  private readonly fb = inject(FormBuilder);
  private readonly svc = inject(MatriculasService);
  private readonly gradosSvc = inject(GradosService);
  private readonly estSvc = inject(EstudiantesService);
  private readonly notif = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  cargando = signal(false);
  guardando = signal(false);
  modalVisible = signal(false);
  confirmVisible = signal(false);

  editando = signal(false);
  tab = signal<'estudiante' | 'matricula' | 'apoderado'>('estudiante');

  matriculas = signal<Matricula[]>([]);
  estudiantes = signal<Estudiante[]>([]);

  // IDs reales del catálogo dbo.grade de GestionAcademica.
  // Se inicializan localmente para que los desplegables nunca queden vacíos
  // si el endpoint /grados/activos responde con una envoltura no reconocida.
  private readonly catalogoGradosBase: Grado[] = [
    { id: 65, nombre: '3 años', nivel: 'INICIAL', orden: 1, estado: 'ACTIVO' },
    { id: 66, nombre: '4 años', nivel: 'INICIAL', orden: 2, estado: 'ACTIVO' },
    { id: 67, nombre: '5 años', nivel: 'INICIAL', orden: 3, estado: 'ACTIVO' },
    { id: 68, nombre: '1ero de Primaria', nivel: 'PRIMARIA', orden: 1, estado: 'ACTIVO' },
    { id: 69, nombre: '2do de Primaria', nivel: 'PRIMARIA', orden: 2, estado: 'ACTIVO' },
    { id: 70, nombre: '3ero de Primaria', nivel: 'PRIMARIA', orden: 3, estado: 'ACTIVO' },
    { id: 71, nombre: '4to de Primaria', nivel: 'PRIMARIA', orden: 4, estado: 'ACTIVO' },
    { id: 72, nombre: '5to de Primaria', nivel: 'PRIMARIA', orden: 5, estado: 'ACTIVO' },
    { id: 73, nombre: '6to de Primaria', nivel: 'PRIMARIA', orden: 6, estado: 'ACTIVO' },
    { id: 1, nombre: '1ero de Secundaria', nivel: 'SECUNDARIA', orden: 1, estado: 'ACTIVO' },
    { id: 2, nombre: '2do de Secundaria', nivel: 'SECUNDARIA', orden: 2, estado: 'ACTIVO' },
    { id: 74, nombre: '3ero de Secundaria', nivel: 'SECUNDARIA', orden: 3, estado: 'ACTIVO' },
    { id: 75, nombre: '4to de Secundaria', nivel: 'SECUNDARIA', orden: 4, estado: 'ACTIVO' },
    { id: 76, nombre: '5to de Secundaria', nivel: 'SECUNDARIA', orden: 5, estado: 'ACTIVO' }
  ];

  grados = signal<Grado[]>([...this.catalogoGradosBase]);
  secciones = signal<Seccion[]>([]);

  matriculaSeleccionada = signal<Matricula | null>(null);


  nivelSeleccionado = signal<NivelEducativo>('INICIAL');
  gradoSeleccionado = signal<number | null>(null);
  estudianteIdSeleccionado = signal<number | null>(null);

  form = this.fb.group({
    estudianteId: [null as number | null, Validators.required],
    nivelEducativo: ['INICIAL' as NivelEducativo, Validators.required],
    gradoId: [null as number | null, Validators.required],
    seccionId: [null as number | null, Validators.required],
    // El formulario trabaja con el año académico, no con los periodos internos del BE.
    // ID real de dbo.academic_period: Primer periodo, año 2026.
    periodoId: [1 as number | null],
    anioAcademico: [
      null as number | null,
      [Validators.required, Validators.min(2026), Validators.max(2026)]
    ],

    fechaMatricula: [
      todayLocalDate(),
      [Validators.required, fechaNoFutura()]
    ],

    estado: [
      ESTADO_MATRICULA.MATRICULADO,
      Validators.required
    ],

    dniApoderado: [''],
    nombresApoderado: [''],
    apellidosApoderado: [''],
    parentescoApoderado: [''],
    telefonoApoderado: ['']
  });

  estudiantesActivos = computed(() =>
    this.estudiantes().filter(
      e => normalizar(e.estado) === 'ACTIVO'
    )
  );

  estudianteSeleccionado = computed(() => {
    const id = this.estudianteIdSeleccionado();

    return id
      ? this.estudiantes().find(e => Number(e.id) === id) ?? null
      : null;
  });

  gradosDisponibles = computed(() => {
    const nivel = this.nivelSeleccionado();
    const minimo = nivel === 'INICIAL' ? 3 : 1;
    const maximo = nivel === 'SECUNDARIA' ? 5 : 6;

    return this.grados()
      .filter(g => Number(g.id) > 0)
      .filter(g => nivelDelGrado(g) === nivel)
      .filter(g => ['ACTIVO', 'ACTIVE'].includes(normalizar(g.estado)))
      .map(g => ({
        grado: g,
        numero: numeroGrado(g.nombre, g.orden, nivel)
      }))
      .filter(item => item.numero >= minimo && item.numero <= maximo)
      .sort((a, b) => a.numero - b.numero)
      .map(item => item.grado);
  });

  seccionesDisponibles = computed<SeccionOpcion[]>(() => {
    const gradoId = Number(this.gradoSeleccionado());

    if (!Number.isFinite(gradoId) || gradoId <= 0) {
      return [];
    }

    const activas = this.secciones().filter(section =>
      Number(section.gradoId) === gradoId &&
      ['ACTIVO', 'ACTIVE'].includes(normalizar(section.estado))
    );

    const normalizarNombreSeccion = (nombre: unknown): string =>
      normalizar(nombre)
        .replace(/^SECCION[\s_-]*/, '')
        .replace(/^SECTION[\s_-]*/, '')
        .trim();

    // A y B son las dos secciones oficiales de cada grado y siempre
    // aparecen como opciones seleccionables. Si ya existen en SQL Server,
    // se usa su ID real. Si todavía no existen, se usa un valor temporal
    // negativo SOLO para mantener la selección visual; guardar() lo rechaza
    // expresamente y nunca lo envía al backend.
    const principales: SeccionOpcion[] = ['A', 'B'].map(letra => {
      const existente = activas.find(
        section => normalizarNombreSeccion(section.nombre) === letra
      );

      return {
        key: `grado-${gradoId}-${letra}`,
        id: existente && Number(existente.id) > 0
          ? Number(existente.id)
          : (letra === 'A' ? -1 : -2),
        nombre: letra,
        persistida: !!existente && Number(existente.id) > 0
      };
    });

    // Cualquier sección adicional creada por el usuario también se muestra.
    const adicionales = activas
      .filter(section =>
        !['A', 'B'].includes(normalizarNombreSeccion(section.nombre))
      )
      .map(section => ({
        key: `seccion-${section.id}`,
        id: Number(section.id),
        nombre: String(section.nombre),
        persistida: Number(section.id) > 0
      }));

    return [...principales, ...adicionales];
  });

  haySeccionesPendientes = computed(() =>
    this.seccionesDisponibles().some(section => !section.persistida)
  );


  ngOnInit(): void {
    this.cargarMatriculas();

    this.estSvc.listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: datos => this.estudiantes.set(datos),
        error: () => this.notif.error('No se pudieron cargar los estudiantes.')
      });

    // Los grados y las secciones se obtienen del backend para utilizar IDs reales.
    this.gradosSvc.listarGrados()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: datos => {
          // Se mezclan registros del backend con el catálogo base usando los
          // IDs reales. Si la API no devuelve un grado, sigue visible aquí.
          const porId = new Map<number, Grado>();
          for (const grado of this.catalogoGradosBase) porId.set(Number(grado.id), grado);
          for (const grado of datos ?? []) {
            if (Number(grado?.id) > 0) {
              porId.set(Number(grado.id), {
                ...porId.get(Number(grado.id)),
                ...grado,
                id: Number(grado.id),
                estado: normalizar(grado.estado) === 'INACTIVE' ? 'INACTIVO' : 'ACTIVO'
              } as Grado);
            }
          }
          this.grados.set([...porId.values()]);
        },
        error: error => {
          console.error('[Matrículas] No se pudieron consultar los grados; se usa el catálogo local con IDs reales.', error);
          this.grados.set([...this.catalogoGradosBase]);
        }
      });

    this.gradosSvc.listarSecciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: datos => this.secciones.set(datos),
        error: () => this.notif.error('No se pudieron cargar las secciones.')
      });


    this.form.get('nivelEducativo')!.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(valor => {
        this.nivelSeleccionado.set(
          normalizarNivel(valor) ?? 'INICIAL'
        );
        this.gradoSeleccionado.set(null);

        this.form.patchValue({
          gradoId: null,
          seccionId: null
        }, { emitEvent: false });
      });

    this.form.get('estudianteId')!.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(valor => {
        const id = valor ? Number(valor) : null;
        this.estudianteIdSeleccionado.set(id);

        if (id) {
          this.cargarDatosApoderado(id);
        } else {
          this.form.patchValue({
            dniApoderado: '',
            nombresApoderado: '',
            apellidosApoderado: '',
            parentescoApoderado: '',
            telefonoApoderado: ''
          }, { emitEvent: false });
        }
      });
  }

  /**
   * Completa los datos del apoderado al seleccionar un estudiante.
   * Primero usa los datos del listado y luego consulta el detalle para
   * recuperar los datos completos si el listado no los incluye.
   */
  private cargarDatosApoderado(id: number): void {
    const aplicar = (estudiante: Estudiante | null | undefined): void => {
      if (!estudiante || Number(this.form.get('estudianteId')?.value) !== id) {
        return;
      }

      const nombres = estudiante.nombresApoderado || '';
      const apellidos = estudiante.apellidosApoderado || '';
      const nombreCompleto = estudiante.nombreApoderado || '';
      const partes = nombreCompleto.trim().split(/\s+/).filter(Boolean);

      this.form.patchValue({
        dniApoderado: estudiante.numeroDocumentoApoderado || '',
        nombresApoderado: nombres || (partes.length > 1 ? partes.slice(0, -1).join(' ') : nombreCompleto),
        apellidosApoderado: apellidos || (partes.length > 1 ? partes.slice(-1).join(' ') : ''),
        parentescoApoderado: estudiante.relacionApoderado || '',
        telefonoApoderado: estudiante.telefonoApoderado || ''
      }, { emitEvent: false });
    };

    const desdeListado = this.estudiantes().find(e => Number(e.id) === id);
    aplicar(desdeListado);

    this.estSvc.obtener(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: detalle => aplicar(detalle),
        error: error => console.error(
          '[Matriculas] No se pudo recuperar el apoderado del estudiante:',
          error
        )
      });
  }

  cargarMatriculas(): void {
    this.cargando.set(true);

    this.svc.listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: datos => {
          this.matriculas.set(datos);
          this.cargando.set(false);
        },
        error: () => {
          this.cargando.set(false);
          this.notif.error('No se pudieron cargar las matrículas.');
        }
      });
  }

  etiquetaGrado(grado: Grado): string {
    const nivel = this.nivelSeleccionado();
    const numero = numeroGrado(grado.nombre, grado.orden, nivel);

    if (nivel === 'INICIAL') {
      return `${numero} años`;
    }

    const ordinales: Record<number, string> = {
      1: '1ero',
      2: '2do',
      3: '3ero',
      4: '4to',
      5: '5to',
      6: '6to'
    };

    return nivel === 'PRIMARIA'
      ? `${ordinales[numero]} de Primaria`
      : `${ordinales[numero]} de Secundaria`;
  }

  letraSeccion(nombre: string): string {
    return letraSeccion(nombre) ?? '';
  }

  onNivelChange(): void {
    const nivel = normalizarNivel(
      this.form.get('nivelEducativo')?.value
    ) ?? 'INICIAL';

    this.nivelSeleccionado.set(nivel);
    this.gradoSeleccionado.set(null);

    this.form.patchValue({
      gradoId: null,
      seccionId: null
    }, { emitEvent: false });

  }

  onGradoChange(): void {
    const gradoId = Number(this.form.get('gradoId')?.value) || null;

    this.gradoSeleccionado.set(gradoId);
    this.form.patchValue({ seccionId: null }, { emitEvent: false });

    if (!gradoId) return;

    this.prepararSeccionesAB(gradoId);
  }

  /**
   * A y B son secciones permanentes por cada grado.
   * Si aún no existen en SQL Server, se crean mediante el endpoint real
   * de secciones y luego se recuperan sus IDs antes de permitir matricular.
   */
  private prepararSeccionesAB(
    gradoId: number,
    seccionIdASeleccionar: number | null = null
  ): void {
    // Selección visual inmediata: A queda seleccionada mientras se consulta
    // el backend. Los valores negativos son temporales y no se pueden guardar.
    this.form.patchValue({ seccionId: -1 }, { emitEvent: false });

    this.gradosSvc.asegurarSeccionesAB(gradoId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: seccionesActualizadas => {
          this.secciones.update(actuales => [
            ...actuales.filter(s => Number(s.gradoId) !== gradoId),
            ...seccionesActualizadas
          ]);

          const opciones = seccionesActualizadas.filter(s =>
            ['ACTIVO', 'ACTIVE'].includes(normalizar(s.estado))
          );

          const normalizarNombre = (nombre: unknown): string =>
            normalizar(nombre)
              .replace(/^SECCION[\s_-]*/, '')
              .replace(/^SECTION[\s_-]*/, '')
              .trim();

          const opcionDeseada = seccionIdASeleccionar
            ? opciones.find(s => Number(s.id) === seccionIdASeleccionar)
            : undefined;

          const seccionA = opciones.find(
            s => normalizarNombre(s.nombre) === 'A'
          );

          const seleccion = opcionDeseada ?? seccionA;

          if (seleccion) {
            this.form.patchValue({
              seccionId: Number(seleccion.id)
            }, { emitEvent: false });
          }

          this.notif.success(
            'Secciones A y B verificadas y disponibles para este grado.'
          );
        },
        error: error => {
          console.error(
            '[Matrículas] No se pudieron asegurar las secciones A y B:',
            error
          );
          // Mantener A seleccionada visualmente. No es un ID de BD y
          // guardar() impedirá enviar esta selección hasta tener el ID real.
          this.form.patchValue({ seccionId: -1 }, { emitEvent: false });
          this.notif.error(
            error?.error?.message ||
            error?.error?.error ||
            'No se pudieron registrar las secciones A y B en la base de datos. Verifique el endpoint de secciones.'
          );
        }
      });
  }

  /**
   * Carga las secciones reales del grado seleccionado.
   * Se conserva este método porque también lo utiliza el flujo de edición.
   * Si se indica un ID, intenta mantener esa sección; de lo contrario,
   * selecciona A después de verificar/crear A y B en el backend.
   */
  private cargarSeccionesDeGrado(
    gradoId: number,
    seccionIdASeleccionar: number | null = null
  ): void {
    this.gradoSeleccionado.set(gradoId);
    this.prepararSeccionesAB(gradoId, seccionIdASeleccionar);
  }

  onAnioChange(): void {
    const anio = Number(this.form.get('anioAcademico')?.value);

    // El periodo válido disponible en la base de datos es el ID 1 (2026).
    if (anio !== 2026) {
      this.form.patchValue({
        anioAcademico: null,
        periodoId: null
      }, { emitEvent: false });
      return;
    }

    this.form.patchValue({
      anioAcademico: 2026,
      periodoId: 1
    }, { emitEvent: false });
  }

  siguienteTab(): void {
    if (this.tab() === 'estudiante') {
      if (this.form.get('estudianteId')?.invalid) {
        this.form.get('estudianteId')?.markAsTouched();
        return;
      }

      this.tab.set('matricula');
      return;
    }

    if (this.tab() === 'matricula') {
      const campos = [
        'nivelEducativo',
        'gradoId',
        'seccionId',
        'anioAcademico',
        'fechaMatricula'
      ];

      campos.forEach(campo =>
        this.form.get(campo)?.markAsTouched()
      );

      if (campos.some(campo => this.form.get(campo)?.invalid)) {
        return;
      }

      this.tab.set('apoderado');
    }
  }

  anteriorTab(): void {
    if (this.tab() === 'apoderado') {
      this.tab.set('matricula');
    } else if (this.tab() === 'matricula') {
      this.tab.set('estudiante');
    }
  }

  abrirFormulario(): void {
    this.editando.set(false);
    this.matriculaSeleccionada.set(null);
    this.tab.set('estudiante');

    this.form.reset({
      estudianteId: null,
      nivelEducativo: 'INICIAL',
      gradoId: null,
      seccionId: null,
      periodoId: 1,
      anioAcademico: 2026,
      fechaMatricula: todayLocalDate(),
      estado: ESTADO_MATRICULA.MATRICULADO,
      dniApoderado: '',
      nombresApoderado: '',
      apellidosApoderado: '',
      parentescoApoderado: '',
      telefonoApoderado: ''
    });

    this.estudianteIdSeleccionado.set(null);
    this.nivelSeleccionado.set('INICIAL');
    this.gradoSeleccionado.set(null);

    this.modalVisible.set(true);
  }

  editarFormulario(matricula: Matricula): void {
    this.editando.set(true);
    this.matriculaSeleccionada.set(matricula);
    this.tab.set('estudiante');

    this.form.patchValue({
      estudianteId: matricula.estudianteId,
      nivelEducativo: matricula.nivelEducativo,
      gradoId: matricula.gradoId,
      seccionId: null,
      periodoId: matricula.periodoId,
      anioAcademico: matricula.anioAcademico,
      fechaMatricula: matricula.fechaMatricula,
      estado: matricula.estado,
      dniApoderado: matricula.dniApoderado || '',
      nombresApoderado: matricula.nombresApoderado || '',
      apellidosApoderado: matricula.apellidosApoderado || '',
      parentescoApoderado: matricula.parentescoApoderado || '',
      telefonoApoderado: matricula.telefonoApoderado || ''
    });

    this.estudianteIdSeleccionado.set(matricula.estudianteId);
    this.nivelSeleccionado.set(
      normalizarNivel(matricula.nivelEducativo) ?? 'INICIAL'
    );
    this.gradoSeleccionado.set(Number(matricula.gradoId) || null);

    this.modalVisible.set(true);

    if (Number(matricula.gradoId) > 0) {
      this.cargarSeccionesDeGrado(
        Number(matricula.gradoId),
        Number(matricula.seccionId) || null
      );
    }
  }

  cerrarFormulario(): void {
    this.modalVisible.set(false);
  }

  guardar(): void {
    if (this.guardando()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      if (this.form.get('estudianteId')?.invalid) {
        this.tab.set('estudiante');
      } else {
        this.tab.set('matricula');
      }

      return;
    }

    const anio = Number(this.form.get('anioAcademico')?.value);

    if (anio !== 2026) {
      this.notif.error('Seleccione el Primer periodo — 2026.');
      this.tab.set('matricula');
      return;
    }

    // Enviar el ID real del periodo académico seleccionado.
    this.form.patchValue({ periodoId: 1 }, { emitEvent: false });

    const gradoId = Number(this.form.get('gradoId')?.value);
    const seccionId = Number(this.form.get('seccionId')?.value);

    const gradoValido = this.gradosDisponibles()
      .some(g => Number(g.id) === gradoId);

    const seccionSeleccionada = this.seccionesDisponibles()
      .find(s => Number(s.id) === seccionId);

    const seccionValida = !!seccionSeleccionada?.persistida;

    if (!gradoValido || !seccionValida || !Number.isInteger(seccionId) || seccionId <= 0) {
      this.notif.error(
        'Seleccione A o B. Las secciones deben estar registradas en la base de datos para guardar la matrícula.'
      );
      this.tab.set('matricula');
      return;
    }

    this.guardando.set(true);

    const body: MatriculaForm = buildMatriculaForm(
      this.form.getRawValue()
    );

    const seleccionada = this.matriculaSeleccionada();

    const operacion = this.editando() && seleccionada
      ? this.svc.editar(seleccionada.id, body)
      : this.svc.crear(body);

    operacion
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notif.success(
            this.editando()
              ? 'Matrícula actualizada correctamente.'
              : 'Matrícula registrada correctamente.'
          );

          this.guardando.set(false);
          this.cerrarFormulario();
          this.cargarMatriculas();
        },
        error: (error: HttpErrorResponse) => {
          this.guardando.set(false);

          this.notif.error(
            error?.error?.error ||
            error?.message ||
            'No se pudo guardar la matrícula.'
          );
        }
      });
  }

  eliminar(): void {
    const matricula = this.matriculaSeleccionada();

    if (!matricula) return;

    this.svc.eliminar(matricula.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.confirmVisible.set(false);
          this.notif.success('Matrícula eliminada.');
          this.cargarMatriculas();
        },
        error: () => {
          this.confirmVisible.set(false);
          this.notif.error('No se pudo eliminar la matrícula.');
        }
      });
  }
}
