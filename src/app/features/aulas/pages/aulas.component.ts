
import {
  Component,
  inject,
  signal,
  computed,
  OnInit,
  DestroyRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';
import { HttpClient } from '@angular/common/http';

import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { GradosService } from '../../grados/services/grados.service';
import { ProfesoresService } from '../../profesores/services/profesores.service';
import { Grado, Seccion } from '../../grados/interfaces/grado.interface';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

interface SeccionDisponible {
  key: string;
  id: number | null;
  nombre: string;
  turno: string;
  persistida: boolean;
}

export interface Aula {
  id: number;
  codigo: string;
  nombre: string;
  nivelEducativo: string;
  gradoId: number;
  gradoNombre?: string;
  seccionId: number;
  seccionNombre?: string;
  anioAcademico: number;
  capacidad: number;
  profesorId?: number;
  profesorNombre?: string;
  profesorEspecialidad?: string;
  estado: string;
  totalMatriculados?: number;
}

type ApiRecord = Record<string, unknown>;

function isApiRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value);
}

function readApiValue(
  record: ApiRecord,
  ...keys: string[]
): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }

  return undefined;
}

function readApiNumber(
  record: ApiRecord,
  fallback: number,
  ...keys: string[]
): number {
  const value = readApiValue(record, ...keys);
  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
}

function readApiString(
  record: ApiRecord,
  fallback: string,
  ...keys: string[]
): string {
  const value = readApiValue(record, ...keys);

  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : fallback;
}

function readOptionalApiNumber(
  record: ApiRecord,
  ...keys: string[]
): number | undefined {
  const value = readApiValue(record, ...keys);

  if (value === undefined || value === '') {
    return undefined;
  }

  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function readOptionalApiString(
  record: ApiRecord,
  ...keys: string[]
): string | undefined {
  const value = readApiValue(record, ...keys);

  return typeof value === 'string' ? value : undefined;
}

function mapAula(raw: unknown): Aula {
  if (!isApiRecord(raw)) {
    throw new Error('Invalid classroom response: expected an object.');
  }

  return {
    id: readApiNumber(raw, 0, 'id'),
    codigo: readApiString(raw, '', 'codigo', 'code'),
    nombre: readApiString(raw, '', 'nombre', 'name'),
    nivelEducativo: readApiString(
      raw, '', 'nivelEducativo', 'educationLevel'
    ),
    gradoId: readApiNumber(raw, 0, 'gradoId'),
    gradoNombre: readOptionalApiString(
      raw, 'gradoNombre', 'gradeName'
    ),
    seccionId: readApiNumber(raw, 0, 'seccionId'),
    seccionNombre: readOptionalApiString(
      raw, 'seccionNombre', 'sectionName'
    ),
    anioAcademico: readApiNumber(
      raw, 0, 'anioAcademico', 'academicYear'
    ),
    capacidad: readApiNumber(raw, 0, 'capacidad', 'capacity'),
    profesorId: readOptionalApiNumber(raw, 'profesorId'),
    profesorNombre: readOptionalApiString(
      raw, 'profesorNombre', 'teacherName'
    ),
    profesorEspecialidad: readOptionalApiString(
      raw, 'profesorEspecialidad', 'teacherSpecialty'
    ),
    estado: readApiString(raw, 'ACTIVO', 'estado', 'status'),
    totalMatriculados: readOptionalApiNumber(
      raw, 'totalMatriculados', 'totalEnrolled'
    )
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (isApiRecord(error)) {
    const body = error['error'];

    if (isApiRecord(body) && typeof body['message'] === 'string') {
      return body['message'];
    }

    if (typeof error['message'] === 'string') {
      return error['message'];
    }
  }

  return fallback;
}

@Component({
  selector: 'app-aulas',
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
      <h2>🏛️ Aulas</h2>
      <p>Gestión de aulas por nivel, grado y sección</p>
    </div>
    <div class="d-flex gap-2">
      <button
        type="button"
        class="btn btn-outline btn-sm"
        (click)="toggleDeleted()">
        {{ showDeleted() ? '📋 Ver activas' : '🗑️ Eliminadas' }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        (click)="openModal()">
        + Nueva Aula
      </button>
    </div>
  </div>

  <div class="filter-bar">
    <div class="form-group">
      <label for="aulaFiltroNivel">Nivel</label>
      <select
        id="aulaFiltroNivel"
        class="form-control"
        [ngModel]="filterNivel()"
        (ngModelChange)="filterNivel.set($event); applyFilters()">
        <option value="">Todos</option>
        <option value="INICIAL">Inicial</option>
        <option value="PRIMARIA">Primaria</option>
        <option value="SECUNDARIA">Secundaria</option>
      </select>
    </div>

    <div class="form-group">
      <label for="aulaFiltroAnio">Año Académico</label>
      <select
        id="aulaFiltroAnio"
        class="form-control"
        [ngModel]="filterAnio()"
        (ngModelChange)="filterAnio.set($event); applyFilters()">
        <option value="">Todos</option>
        @for (year of years; track year) {
          <option [value]="year">{{ year }}</option>
        }
      </select>
    </div>

    <div class="form-group">
      <label for="aulaFiltroBuscar">Buscar</label>
      <input
        id="aulaFiltroBuscar"
        class="form-control"
        [ngModel]="filterBusqueda()"
        (ngModelChange)="filterBusqueda.set($event); applyFilters()"
        placeholder="Código, nombre..." />
    </div>

    <button
      type="button"
      class="btn btn-outline btn-sm"
      style="align-self:flex-end"
      (click)="clearFilters()">
      ✕ Limpiar
    </button>
  </div>

  <div class="card">
    @if (loading()) {
      <div class="loading-wrap">
        <div class="spinner-md"></div>
        Cargando aulas...
      </div>
    } @else if (filteredRecords().length === 0) {
      <div class="empty-state">
        <div class="empty-icon">🏛️</div>
        <p>No se encontraron aulas</p>
        <button
          type="button"
          class="btn btn-primary"
          (click)="openModal()">
          + Registrar aula
        </button>
      </div>
    } @else {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Código</th>
              <th>Nombre</th>
              <th>Nivel</th>
              <th>Grado / Sección</th>
              <th>Año</th>
              <th>Capacidad</th>
              <th>Matriculados</th>
              <th>Profesor Tutor</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            @for (
              classroom of paginatedRecords();
              track classroom.id;
              let i = $index
            ) {
              <tr>
                <td class="text-muted text-sm">
                  {{ (currentPage() - 1) * pageSize + i + 1 }}
                </td>
                <td><strong>{{ classroom.codigo }}</strong></td>
                <td>{{ classroom.nombre }}</td>
                <td>
                  <span class="badge badge-{{ classroom.nivelEducativo.toLowerCase() }}">
                    {{ classroom.nivelEducativo }}
                  </span>
                </td>
                <td>
                  {{ classroom.gradoNombre }} /
                  <strong>{{ classroom.seccionNombre }}</strong>
                </td>
                <td>{{ classroom.anioAcademico }}</td>
                <td>{{ classroom.capacidad }}</td>
                <td>
                  <span
                    [class]="(classroom.totalMatriculados || 0) >= classroom.capacidad
                      ? 'badge badge-eliminado'
                      : 'badge badge-activo'">
                    {{ classroom.totalMatriculados || 0 }} /
                    {{ classroom.capacidad }}
                  </span>
                </td>
                <td class="text-sm">
                  {{ classroom.profesorNombre || '—' }}
                  @if (classroom.profesorEspecialidad) {
                    <br />
                    <span class="text-muted">
                      {{ classroom.profesorEspecialidad }}
                    </span>
                  }
                </td>
                <td>
                  <span class="badge badge-{{ classroom.estado.toLowerCase() }}">
                    {{ classroom.estado }}
                  </span>
                </td>
                <td>
                  <div class="acciones">
                    @if (classroom.estado !== 'ELIMINADO') {
                      <button
                        type="button"
                        class="btn btn-outline btn-sm btn-icon"
                        title="Editar"
                        aria-label="Editar aula"
                        (click)="openModal(classroom)">
                        ✏️
                      </button>
                      <button
                        type="button"
                        class="btn btn-danger btn-sm btn-icon"
                        title="Eliminar"
                        aria-label="Eliminar aula"
                        (click)="confirmDelete(classroom)">
                        🗑️
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="btn btn-success btn-sm"
                        aria-label="Restaurar aula"
                        (click)="restore(classroom)">
                        ↩️
                      </button>
                    }
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPages() > 1) {
        <div class="pagination">
          <button
            type="button"
            class="page-btn"
            aria-label="Primera página"
            (click)="goToPage(1)"
            [disabled]="currentPage() === 1">
            «
          </button>
          <button
            type="button"
            class="page-btn"
            aria-label="Página anterior"
            (click)="goToPage(currentPage() - 1)"
            [disabled]="currentPage() === 1">
            ‹
          </button>

          @for (page of pages(); track page) {
            <button
              type="button"
              class="page-btn"
              [class.active]="page === currentPage()"
              [attr.aria-current]="page === currentPage() ? 'page' : null"
              (click)="goToPage(page)">
              {{ page }}
            </button>
          }

          <button
            type="button"
            class="page-btn"
            aria-label="Página siguiente"
            (click)="goToPage(currentPage() + 1)"
            [disabled]="currentPage() === totalPages()">
            ›
          </button>
          <button
            type="button"
            class="page-btn"
            aria-label="Última página"
            (click)="goToPage(totalPages())"
            [disabled]="currentPage() === totalPages()">
            »
          </button>
        </div>
      }

      <p class="text-muted text-sm mt-4" style="text-align:center">
        {{ filteredRecords().length }} aula(s)
      </p>
    }
  </div>
</div>

@if (showModal()) {
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>{{ editing ? '✏️ Editar Aula' : '+ Nueva Aula' }}</h3>
        <button
          type="button"
          class="btn-close-modal"
          aria-label="Cerrar formulario"
          (click)="closeModal()">
          ×
        </button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save()">
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group">
              <label for="aulaCodigo">Código *</label>
              <input
                id="aulaCodigo"
                class="form-control"
                formControlName="codigo"
                placeholder="Ej: AULA-P1A"
                [attr.aria-invalid]="form.get('codigo')?.invalid && form.get('codigo')?.touched"
                aria-describedby="aulaCodigoError" />
              @if (form.get('codigo')?.invalid && form.get('codigo')?.touched) {
                <span id="aulaCodigoError" class="form-error">
                  El código es obligatorio.
                </span>
              }
            </div>

            <div class="form-group">
              <label for="aulaNombre">Nombre *</label>
              <input
                id="aulaNombre"
                class="form-control"
                formControlName="nombre"
                placeholder="Ej: Aula 1A Primaria"
                [attr.aria-invalid]="form.get('nombre')?.invalid && form.get('nombre')?.touched"
                aria-describedby="aulaNombreError" />
              @if (form.get('nombre')?.invalid && form.get('nombre')?.touched) {
                <span id="aulaNombreError" class="form-error">
                  El nombre es obligatorio.
                </span>
              }
            </div>

            <div class="form-group">
              <label for="aulaNivel">Nivel Educativo *</label>
              <select
                id="aulaNivel"
                class="form-control"
                formControlName="nivelEducativo"
                (change)="onLevelChange()">
                <option value="INICIAL">Inicial</option>
                <option value="PRIMARIA">Primaria</option>
                <option value="SECUNDARIA">Secundaria</option>
              </select>
            </div>

            <div class="form-group">
              <label for="aulaGrado">Grado *</label>
              <select
                id="aulaGrado"
                class="form-control"
                formControlName="gradoId"
                [attr.aria-invalid]="form.get('gradoId')?.invalid && form.get('gradoId')?.touched"
                aria-describedby="aulaGradoError">
                <option value="">Seleccionar grado</option>
                @for (grade of filteredGrades(); track grade.id) {
                  <option [value]="grade.id">{{ grade.nombre }}</option>
                }
              </select>
              @if (form.get('gradoId')?.invalid && form.get('gradoId')?.touched) {
                <span id="aulaGradoError" class="form-error">
                  Selecciona un grado.
                </span>
              }
            </div>

            <div class="form-group">
              <label for="aulaSeccion">Sección *</label>
              <select
                id="aulaSeccion"
                class="form-control"
                formControlName="seccionId"
                [attr.aria-invalid]="form.get('seccionId')?.invalid && form.get('seccionId')?.touched">
                <option [ngValue]="null">Seleccionar sección</option>
                @for (section of filteredSections(); track section.key) {
                  <option [ngValue]="section.id ?? section.nombre">
                    {{ section.nombre }}
                  </option>
                }
              </select>
            </div>

            <div class="form-group">
              <label for="aulaAnio">Año Académico *</label>
              <input
                id="aulaAnio"
                class="form-control"
                type="number"
                formControlName="anioAcademico"
                [attr.aria-invalid]="form.get('anioAcademico')?.invalid && form.get('anioAcademico')?.touched"
                aria-describedby="aulaAnioError" />
              @if (form.get('anioAcademico')?.invalid && form.get('anioAcademico')?.touched) {
                <span id="aulaAnioError" class="form-error">
                  El año académico es obligatorio.
                </span>
              }
            </div>

            <div class="form-group">
              <label for="aulaCapacidad">Capacidad máxima *</label>
              <input
                id="aulaCapacidad"
                class="form-control"
                type="number"
                formControlName="capacidad"
                placeholder="Ej: 30"
                [attr.aria-invalid]="form.get('capacidad')?.invalid && form.get('capacidad')?.touched"
                aria-describedby="aulaCapacidadError" />
              @if (form.get('capacidad')?.invalid && form.get('capacidad')?.touched) {
                <span id="aulaCapacidadError" class="form-error">
                  La capacidad es obligatoria y debe ser mínimo 1.
                </span>
              }
            </div>

            <div class="form-group">
              <label for="aulaProfesor">Profesor Tutor (opcional)</label>
              <select
                id="aulaProfesor"
                class="form-control"
                formControlName="profesorId">
                <option [ngValue]="null">Sin asignar</option>
                @for (teacher of teachers(); track teacher.id) {
                  <option [ngValue]="teacher.id">
                    {{ teacher.apellidos }}, {{ teacher.nombres }}
                  </option>
                }
              </select>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button
            type="button"
            class="btn btn-outline"
            (click)="closeModal()">
            Cancelar
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            [disabled]="saving()">
            {{ saving() ? 'Guardando...' : (editing ? 'Actualizar' : 'Guardar') }}
          </button>
        </div>
      </form>
    </div>
  </div>
}

<app-confirm-dialog
  [visible]="showConfirm()"
  titulo="Eliminar Aula"
  [mensaje]="'¿Eliminar el aula ' + (selected()?.nombre || '') + '?'"
  tipo="danger"
  (confirmado)="delete()"
  (cancelado)="showConfirm.set(false)" />
`
})
export class AulasComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly notif = inject(NotificationService);
  private readonly gradosSvc = inject(GradosService);
  private readonly profSvc = inject(ProfesoresService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private readonly url = `${environment.apiUrl}/aulas`;

  loading = signal(false);
  saving = signal(false);
  showModal = signal(false);
  showConfirm = signal(false);
  showDeleted = signal(false);
  editing = false;

  selected = signal<Aula | null>(null);
  currentPage = signal(1);
  pageSize = 10;

  records = signal<Aula[]>([]);
  grades = signal<Grado[]>([]);
  sections = signal<Seccion[]>([]);

  // Incluye profesores activos e inactivos; excluye únicamente los eliminados.
  // Se ordenan por apellidos y nombres para facilitar su selección.
  teachers = computed(() =>
    this.profSvc.getDatos()()
      .filter(teacher => {
        const status = String(teacher.estado ?? '').trim().toUpperCase();
        return status !== 'ELIMINADO' && status !== 'DELETED';
      })
      .sort((a, b) =>
        `${a.apellidos} ${a.nombres}`.localeCompare(
          `${b.apellidos} ${b.nombres}`,
          'es',
          { sensitivity: 'base' }
        )
      )
  );

  selectedLevel = signal<string>('PRIMARIA');
  selectedGrade = signal<number | null>(null);

  years = [
    new Date().getFullYear(),
    new Date().getFullYear() - 1,
    new Date().getFullYear() + 1
  ];

  filterNivel = signal('');
  filterAnio = signal('');
  filterBusqueda = signal('');

  form = this.fb.group({
    codigo: ['', Validators.required],
    nombre: ['', Validators.required],
    nivelEducativo: ['PRIMARIA', Validators.required],
    gradoId: [null as number | null, Validators.required],
    seccionId: [null as number | string | null, Validators.required],
    anioAcademico: [new Date().getFullYear(), Validators.required],
    capacidad: [30, [Validators.required, Validators.min(1)]],
    profesorId: [null as number | null]
  });

  private fallbackGrades(): Grado[] {
    const rows: Array<[number, string, string, number]> = [
      [65, '3 años', 'INICIAL', 1],
      [66, '4 años', 'INICIAL', 2],
      [67, '5 años', 'INICIAL', 3],
      [68, '1° Primaria', 'PRIMARIA', 1],
      [69, '2° Primaria', 'PRIMARIA', 2],
      [70, '3° Primaria', 'PRIMARIA', 3],
      [71, '4° Primaria', 'PRIMARIA', 4],
      [72, '5° Primaria', 'PRIMARIA', 5],
      [73, '6° Primaria', 'PRIMARIA', 6],
      [1, '1° Secundaria', 'SECUNDARIA', 1],
      [2, '2° Secundaria', 'SECUNDARIA', 2],
      [74, '3° Secundaria', 'SECUNDARIA', 3],
      [75, '4° Secundaria', 'SECUNDARIA', 4],
      [76, '5° Secundaria', 'SECUNDARIA', 5]
    ];

    return rows.map(([id, nombre, nivel, orden]) => ({
      id,
      nombre,
      nivel: nivel as Grado['nivel'],
      orden,
      descripcion: '',
      estado: 'ACTIVO'
    }));
  }

  private cargarSeccionesDelGrado(gradoId: number): void {
    this.gradosSvc.asegurarSeccionesAB(gradoId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: secciones => {
          const otras = this.sections().filter(
            section => Number(section.gradoId) !== gradoId
          );
          this.sections.set([...otras, ...secciones]);
        },
        error: () => {
          // No mostrar mensajes adicionales en el formulario.
        }
      });
  }

  // Acepta los estados que puede devolver el backend (ACTIVE)
  // y los valores usados por el frontend (ACTIVO).
  private isActiveStatus(status: unknown): boolean {
    const normalized = String(status ?? '').trim().toUpperCase();
    return normalized === 'ACTIVO' || normalized === 'ACTIVE';
  }

  filteredGrades = computed(() => {
    const level = String(this.selectedLevel() ?? '')
      .trim()
      .toUpperCase();

    return this.grades().filter(grade =>
      String(grade.nivel ?? '').trim().toUpperCase() === level &&
      this.isActiveStatus(grade.estado)
    );
  });

  filteredSections = computed<SeccionDisponible[]>(() => {
    const gradeId = this.selectedGrade();

    if (gradeId === null) {
      return [];
    }

    const activeSections = this.sections().filter(section =>
      Number(section.gradoId) === gradeId &&
      this.isActiveStatus(section.estado)
    );

    const normalizeName = (value: string): string =>
      String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toUpperCase()
        .replace(/^SECCION\s*/, '')
        .replace(/^SECTION\s*/, '');

    // El formulario admite únicamente las secciones A y B.
    return (['A', 'B'] as const).map(letter => {
      const existing = activeSections.find(
        section => normalizeName(section.nombre) === letter
      );

      return {
        key: `section-${gradeId}-${letter}`,
        id: existing && Number(existing.id) > 0 ? Number(existing.id) : null,
        nombre: letter,
        turno: existing?.turno || '',
        persistida: !!existing && Number(existing.id) > 0
      };
    });
  });

  hasUnregisteredSections = computed(() =>
    this.filteredSections().some(section => !section.persistida)
  );

  filteredRecords = computed(() => {
    let list = this.showDeleted()
      ? this.records().filter(record => record.estado === 'ELIMINADO')
      : this.records().filter(record => record.estado !== 'ELIMINADO');

    const level = this.filterNivel();
    const year = this.filterAnio();
    const search = this.filterBusqueda().toLowerCase();

    if (level) {
      list = list.filter(record => record.nivelEducativo === level);
    }

    if (year) {
      list = list.filter(record => record.anioAcademico === Number(year));
    }

    if (search) {
      list = list.filter(record =>
        record.codigo.toLowerCase().includes(search) ||
        record.nombre.toLowerCase().includes(search)
      );
    }

    return list;
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredRecords().length / this.pageSize))
  );

  pages = computed(() =>
    Array.from({ length: this.totalPages() }, (_, index) => index + 1)
  );

  paginatedRecords = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;

    return this.filteredRecords().slice(
      start,
      start + this.pageSize
    );
  });

  ngOnInit(): void {
    this.load();

    this.gradosSvc.listarGrados()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          // Si el endpoint no devuelve grados activos, se mantiene el catálogo
          // oficial del proyecto para que el formulario no quede vacío.
          const catalog = [...this.fallbackGrades(), ...data];
          const byId = new Map<number, Grado>();
          catalog.forEach(grade => byId.set(Number(grade.id), grade));
          this.grades.set([...byId.values()]);
        },
        error: () => {
          this.grades.set(this.fallbackGrades());
          this.notif.error(
            'No se pudieron consultar los grados. Se cargó el catálogo de grados configurado.'
          );
        }
      });

    this.profSvc.listarTodos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error: unknown) => {
          this.notif.error(
            getErrorMessage(error, 'No se pudieron cargar los profesores.')
          );
        }
      });

    this.form.get('nivelEducativo')!.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => {
        this.selectedLevel.set(value || 'PRIMARIA');
        this.selectedGrade.set(null);

        this.form.patchValue(
          { gradoId: null, seccionId: null },
          { emitEvent: false }
        );
      });

    this.form.get('gradoId')!.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => {
        const gradeId = value ? Number(value) : null;
        this.selectedGrade.set(gradeId);

        this.form.patchValue(
          { seccionId: null },
          { emitEvent: false }
        );

        if (gradeId !== null) {
          this.cargarSeccionesDelGrado(gradeId);
        }
      });
  }

  load(): void {
    this.loading.set(true);

    this.http.get<unknown>(this.url)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          try {
            const classrooms = extractArray(response, isApiRecord)
              .map(mapAula);

            this.records.set(classrooms);
          } catch (error: unknown) {
            this.notif.error(
              getErrorMessage(error, 'No se pudieron interpretar las aulas.')
            );
            this.records.set([]);
          } finally {
            this.loading.set(false);
          }
        },
        error: (error: unknown) => {
          this.notif.error(
            getErrorMessage(error, 'Error al cargar las aulas.')
          );
          this.records.set([]);
          this.loading.set(false);
        }
      });
  }

  onLevelChange(): void {
    this.selectedLevel.set(
      this.form.get('nivelEducativo')?.value ?? 'PRIMARIA'
    );

    this.selectedGrade.set(null);

    this.form.patchValue({
      gradoId: null,
      seccionId: null
    });
  }

  onGradeChange(): void {
    const gradeId = Number(this.form.get('gradoId')?.value) || null;
    this.selectedGrade.set(gradeId);
    this.form.patchValue({ seccionId: null });

    if (gradeId !== null) {
      this.cargarSeccionesDelGrado(gradeId);
    }
  }

  applyFilters(): void {
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.filterNivel.set('');
    this.filterAnio.set('');
    this.filterBusqueda.set('');
    this.currentPage.set(1);
  }

  openModal(classroom?: Aula): void {
    this.editing = !!classroom;
    this.selected.set(classroom ?? null);

    if (classroom) {
      this.form.patchValue({
        codigo: classroom.codigo,
        nombre: classroom.nombre,
        nivelEducativo: classroom.nivelEducativo,
        gradoId: classroom.gradoId,
        seccionId: classroom.seccionId,
        anioAcademico: classroom.anioAcademico,
        capacidad: classroom.capacidad,
        profesorId: classroom.profesorId ?? null
      });

      this.selectedLevel.set(classroom.nivelEducativo ?? 'PRIMARIA');
      this.selectedGrade.set(classroom.gradoId ?? null);
      if (classroom.gradoId) {
        this.cargarSeccionesDelGrado(classroom.gradoId);
      }
    } else {
      // Al crear un aula, seleccionar el primer grado de Primaria disponible
      // para que las secciones A y B se carguen desde el inicio.
      const defaultGrade = this.grades().find(grade =>
        String(grade.nivel ?? '').trim().toUpperCase() === 'PRIMARIA' &&
        this.isActiveStatus(grade.estado)
      );
      const defaultGradeId = defaultGrade ? Number(defaultGrade.id) : null;

      this.form.reset({
        nivelEducativo: 'PRIMARIA',
        gradoId: defaultGradeId,
        seccionId: null,
        anioAcademico: new Date().getFullYear(),
        capacidad: 30,
        profesorId: null
      }, { emitEvent: false });

      this.selectedLevel.set('PRIMARIA');
      this.selectedGrade.set(defaultGradeId);

      if (defaultGradeId !== null) {
        this.cargarSeccionesDelGrado(defaultGradeId);
      }
    }

    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const selectedSectionValue = this.form.value.seccionId;
    const selectedSection = this.filteredSections().find(section =>
      section.id === Number(selectedSectionValue) ||
      section.nombre === String(selectedSectionValue).trim().toUpperCase()
    );
    const selectedSectionId = selectedSection?.id;

    if (!selectedSectionId) {
      return;
    }

    this.saving.set(true);

    const body = {
      ...this.form.value,
      gradoId: Number(this.form.value.gradoId),
      seccionId: selectedSectionId,
      profesorId: this.form.value.profesorId
        ? Number(this.form.value.profesorId)
        : null
    };

    const selectedClassroom = this.selected();

    const request = this.editing && selectedClassroom
      ? this.http.put<unknown>(
          `${this.url}/${selectedClassroom.id}`,
          body
        )
      : this.http.post<unknown>(this.url, body);

    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notif.success(
            this.editing ? 'Aula actualizada' : 'Aula registrada'
          );

          this.saving.set(false);
          this.closeModal();
          this.load();
        },
        error: (error: unknown) => {
          this.notif.error(
            getErrorMessage(error, 'Error al guardar el aula.')
          );
          this.saving.set(false);
        }
      });
  }

  confirmDelete(classroom: Aula): void {
    this.selected.set(classroom);
    this.showConfirm.set(true);
  }

  delete(): void {
    const classroom = this.selected();

    if (!classroom) {
      this.showConfirm.set(false);
      return;
    }

    this.http.delete<unknown>(`${this.url}/${classroom.id}`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notif.success('Aula eliminada');
          this.showConfirm.set(false);
          this.load();
        },
        error: (error: unknown) => {
          this.notif.error(
            getErrorMessage(error, 'Error al eliminar el aula.')
          );
          this.showConfirm.set(false);
        }
      });
  }

  restore(classroom: Aula): void {
    this.http.patch<unknown>(
      `${this.url}/${classroom.id}/restaurar`,
      {}
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notif.success('Aula restaurada');

          if (this.showDeleted()) {
            this.loadDeleted();
          } else {
            this.load();
          }
        },
        error: (error: unknown) => {
          this.notif.error(
            getErrorMessage(error, 'Error al restaurar el aula.')
          );
        }
      });
  }

  private loadDeleted(): void {
    this.loading.set(true);

    this.http.get<unknown>(`${this.url}/eliminados`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          try {
            this.records.set(
              extractArray(response, isApiRecord).map(mapAula)
            );
          } catch (error: unknown) {
            this.notif.error(
              getErrorMessage(error, 'No se pudieron cargar las aulas eliminadas.')
            );
            this.records.set([]);
          } finally {
            this.loading.set(false);
          }
        },
        error: (error: unknown) => {
          this.notif.error(
            getErrorMessage(error, 'Error al cargar las aulas eliminadas.')
          );
          this.loading.set(false);
        }
      });
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  toggleDeleted(): void {
    this.showDeleted.update(value => !value);
    this.currentPage.set(1);

    if (this.showDeleted()) {
      this.loadDeleted();
    } else {
      this.load();
    }
  }
}
