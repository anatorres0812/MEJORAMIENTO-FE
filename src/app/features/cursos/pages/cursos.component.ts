import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { CursosService } from '../services/cursos.service';
import { Curso, CursoForm } from '../interfaces/curso.interface';
import { GradosService } from '../../grados/services/grados.service';
import { ProfesoresService } from '../../profesores/services/profesores.service';
import { Grado } from '../../grados/interfaces/grado.interface';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { NivelEducativo } from '../../../shared/interfaces';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getErrorMessage(error: unknown): string {
  if (!isRecord(error)) return 'Ocurrió un error inesperado';

  const response = isRecord(error['error']) ? error['error'] : null;
  const message = response?.['error'] ?? response?.['message'] ?? error['message'];

  return typeof message === 'string' && message.trim()
    ? message
    : 'Ocurrió un error inesperado';
}

@Component({
  selector: 'app-cursos',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, ConfirmDialogComponent],
  template: `
<div class="page-container">
  <div class="page-header">
    <div>
      <h2>📚 Cursos / Áreas Curriculares</h2>
      <p>Gestión de cursos por nivel educativo</p>
    </div>
    <div class="d-flex gap-2">
      <button class="btn btn-outline btn-sm" (click)="toggleEliminados()">
        {{ verEliminados() ? 'Ver activos' : '🗑️ Eliminados' }}
      </button>
      <button class="btn btn-primary" (click)="abrirModal()">+ Nuevo Curso</button>
    </div>
  </div>

  <div class="filter-bar">
    <div class="form-group">
      <label for="course-search">Buscar</label>
      <input
        id="course-search"
        class="form-control"
        [(ngModel)]="filtro.busqueda"
        placeholder="Nombre o código..."
        (input)="aplicarFiltros()"
      />
    </div>
    <div class="form-group">
      <label for="course-level-filter">Nivel</label>
      <select id="course-level-filter" class="form-control" [(ngModel)]="filtro.nivel" (change)="aplicarFiltros()">
        <option value="">Todos</option>
        <option value="INICIAL">Inicial</option>
        <option value="PRIMARIA">Primaria</option>
        <option value="SECUNDARIA">Secundaria</option>
      </select>
    </div>
    <button class="btn btn-outline btn-sm" (click)="limpiarFiltros()">✕ Limpiar</button>
  </div>

  <div class="card">
    @if (datosFiltrados().length === 0) {
      <div class="empty-state">
        <div class="empty-icon">📚</div>
        <p>No se encontraron cursos</p>
        @if (!verEliminados()) {
          <button class="btn btn-primary" (click)="abrirModal()">+ Registrar curso</button>
        }
      </div>
    } @else {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nombre</th>
              <th>Nivel</th>
              <th>Grados</th>
              <th>Horas/sem</th>
              <th>Profesor Encargado</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (c of datosPaginados(); track c.id) {
              <tr>
                <td><code>{{ c.codigo }}</code></td>
                <td>
                  <strong>{{ c.nombre }}</strong>
                  @if (c.descripcion) {
                    <br><span class="text-muted text-sm">{{ c.descripcion }}</span>
                  }
                </td>
                <td>
                  <span class="badge badge-{{ c.nivel.toLowerCase() }}">{{ c.nivel }}</span>
                </td>
                <td class="text-sm">
                  @if (c.gradoNombres?.length) {
                    @for (g of c.gradoNombres!; track g) {
                      <span class="badge" style="margin:1px;background:var(--bg-table-head);color:var(--text-secondary)">
                        {{ g }}
                      </span>
                    }
                  } @else {
                    <span class="text-muted">—</span>
                  }
                </td>
                <td>{{ c.horasSemanales || '—' }}</td>
                <td class="text-sm">{{ c.profesorNombre || '—' }}</td>
                <td>
                  <span class="badge badge-{{ c.estado.toLowerCase() }}">{{ c.estado }}</span>
                </td>
                <td>
                  <div class="acciones">
                    @if (c.estado !== 'ELIMINADO') {
                      <button type="button" class="btn btn-outline btn-sm btn-icon" aria-label="Editar curso" (click)="abrirModal(c)">✏️</button>
                      <button type="button" class="btn btn-danger btn-sm btn-icon" aria-label="Eliminar curso" (click)="confirmarEliminar(c)">🗑️</button>
                    } @else {
                      <button class="btn btn-success btn-sm" (click)="restaurar(c)">↩️ Restaurar</button>
                    }
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPaginas() > 1) {
        <div class="pagination">
          <button class="page-btn" (click)="irPagina(1)" [disabled]="paginaActual() === 1">«</button>
          <button class="page-btn" (click)="irPagina(paginaActual() - 1)" [disabled]="paginaActual() === 1">‹</button>
          @for (p of paginas(); track p) {
            <button class="page-btn" [class.active]="p === paginaActual()" (click)="irPagina(p)">
              {{ p }}
            </button>
          }
          <button class="page-btn" (click)="irPagina(paginaActual() + 1)" [disabled]="paginaActual() === totalPaginas()">›</button>
          <button class="page-btn" (click)="irPagina(totalPaginas())" [disabled]="paginaActual() === totalPaginas()">»</button>
        </div>
      }
      <p class="text-muted text-sm mt-4" style="text-align:center">
        {{ datosFiltrados().length }} curso(s)
      </p>
    }
  </div>
</div>

@if (modalVisible()) {
  <div class="modal-overlay">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="course-modal-title">
      <div class="modal-header">
        <h3 id="course-modal-title">{{ editando ? 'Editar Curso' : '+ Nuevo Curso' }}</h3>
        <button class="btn-close-modal" (click)="cerrarModal()">×</button>
      </div>

      <form [formGroup]="form" (ngSubmit)="guardar()">
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group">
              <label for="course-code">Código *</label>
              <input id="course-code" class="form-control" formControlName="codigo" placeholder="Ej: SEC-MAT" aria-describedby="course-code-error" />
              @if (form.get('codigo')?.invalid && form.get('codigo')?.touched) {
                <span id="course-code-error" class="form-error" role="alert">Requerido</span>
              }
            </div>

            <div class="form-group">
              <label for="course-level">Nivel *</label>
              <select id="course-level" class="form-control" formControlName="nivel" (change)="onNivelChange()">
                <option value="INICIAL">Inicial</option>
                <option value="PRIMARIA">Primaria</option>
                <option value="SECUNDARIA">Secundaria</option>
              </select>
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <label for="course-name">Nombre del Curso *</label>
              <input id="course-name" class="form-control" formControlName="nombre" placeholder="Ej: Matemática" aria-describedby="course-name-error" />
              @if (form.get('nombre')?.invalid && form.get('nombre')?.touched) {
                <span id="course-name-error" class="form-error" role="alert">Requerido</span>
              }
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <label for="course-description">Descripción</label>
              <textarea id="course-description" class="form-control" formControlName="descripcion" rows="2"></textarea>
            </div>

            <div class="form-group">
              <label for="course-hours">Horas semanales</label>
              <input id="course-hours" class="form-control" type="number" formControlName="horasSemanales" min="1" />
            </div>

            <div class="form-group">
              <label for="course-teacher">Profesor Encargado</label>
              <select id="course-teacher" class="form-control" formControlName="profesorId">
                <option [value]="null">Sin asignar</option>
                @for (p of profesoresActivos(); track p.id) {
                  <option [value]="p.id">{{ p.apellidos }}, {{ p.nombres }}</option>
                }
              </select>
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <span class="form-label">Grados aplicables</span>
              <div class="grados-check-list">
                @for (g of gradosFiltradosPorNivel(); track g.id) {
                  <label class="check-item">
                    <input
                      type="checkbox"
                      [value]="g.id"
                      [checked]="gradoSeleccionado(g.id)"
                      (change)="toggleGrado(g.id, $event)"
                    />
                    {{ g.nombre }}
                  </label>
                }
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="cerrarModal()">Cancelar</button>
          <button type="submit" class="btn btn-primary" [disabled]="guardando()">
            {{ guardando() ? 'Guardando...' : (editando ? 'Actualizar' : 'Guardar') }}
          </button>
        </div>
      </form>
    </section>
  </div>
}

<app-confirm-dialog
  [visible]="confirmVisible()"
  titulo="Eliminar Curso"
  [mensaje]="'¿Eliminar el curso ' + (sel()?.nombre || '') + '?'"
  tipo="danger"
  (confirmado)="eliminar()"
  (cancelado)="confirmVisible.set(false)"
/>
  `,
  styles: [`
    .grados-check-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px;
      background: var(--bg-table-head);
      border-radius: 8px;
      border: 1px solid var(--border);
      max-height: 160px;
      overflow-y: auto;
    }
    .check-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 4px;
    }
    .check-item:hover { background: var(--accent-light); }
    .check-item input { cursor: pointer; }
  `]
})
export class CursosComponent implements OnInit {
  private svc = inject(CursosService);
  private gradosSvc = inject(GradosService);
  private profSvc = inject(ProfesoresService);
  private notif = inject(NotificationService);
  private fb = inject(FormBuilder);

  verEliminados = signal(false);
  modalVisible = signal(false);
  confirmVisible = signal(false);
  guardando = signal(false);
  editando = false;

  sel = signal<Curso | null>(null);
  paginaActual = signal(1);
  pageSize = 10;

  filtro: { busqueda: string; nivel: NivelEducativo | '' } = {
    busqueda: '',
    nivel: ''
  };

  datos = signal<Curso[]>([]);
  grados = signal<Grado[]>([]);
  gradosSeleccionados = signal<number[]>([]);
  nivelModal = signal<NivelEducativo>('PRIMARIA');

  profesoresActivos = computed(() =>
    this.profSvc.getDatos()().filter(p => p.estado === 'ACTIVO')
  );

  form = this.fb.group({
    codigo: ['', Validators.required],
    nombre: ['', Validators.required],
    nivel: ['PRIMARIA' as NivelEducativo, Validators.required],
    descripcion: [''],
    horasSemanales: [null as number | null],
    profesorId: [null as number | null]
  });

  datosFiltrados = computed(() => {
    let lista = this.datos();

    if (this.filtro.busqueda) {
      const busqueda = this.filtro.busqueda.toLowerCase();
      lista = lista.filter(c =>
        c.nombre.toLowerCase().includes(busqueda) ||
        c.codigo.toLowerCase().includes(busqueda)
      );
    }

    if (this.filtro.nivel) {
      lista = lista.filter(c => c.nivel === this.filtro.nivel);
    }

    return this.verEliminados()
      ? lista.filter(c => c.estado === 'ELIMINADO')
      : lista.filter(c => c.estado !== 'ELIMINADO');
  });

  totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.datosFiltrados().length / this.pageSize))
  );

  paginas = computed(() =>
    Array.from({ length: this.totalPaginas() }, (_, i) => i + 1)
  );

  datosPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.pageSize;
    return this.datosFiltrados().slice(inicio, inicio + this.pageSize);
  });

  gradosFiltradosPorNivel = computed(() =>
    this.grados().filter(g =>
      g.nivel === this.nivelModal() && g.estado === 'ACTIVO'
    )
  );

  ngOnInit(): void {
    this.cargar();
    this.gradosSvc.listarGrados().subscribe(datos => this.grados.set(datos));
    this.profSvc.listar().subscribe();

    this.form.get('nivel')!.valueChanges.subscribe(valor => {
      this.nivelModal.set(valor as NivelEducativo || 'PRIMARIA');
      this.gradosSeleccionados.set([]);
    });
  }

  cargar(): void {
    this.svc.listar().subscribe(datos => this.datos.set(datos));
  }

  aplicarFiltros(): void {
    this.paginaActual.set(1);
    this.cargar();
  }

  limpiarFiltros(): void {
    this.filtro = { busqueda: '', nivel: '' };
    this.cargar();
  }

  onNivelChange(): void {
    this.nivelModal.set(
      this.form.get('nivel')?.value as NivelEducativo || 'PRIMARIA'
    );
    this.gradosSeleccionados.set([]);
  }

  gradoSeleccionado(id: number): boolean {
    return this.gradosSeleccionados().includes(id);
  }

  toggleGrado(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;

    this.gradosSeleccionados.update(lista =>
      checked ? [...lista, id] : lista.filter(item => item !== id)
    );
  }

  abrirModal(curso?: Curso): void {
    this.editando = !!curso;
    this.sel.set(curso || null);

    if (curso) {
      this.form.patchValue({
        ...curso,
        profesorId: curso.profesorId ?? null
      });

      this.nivelModal.set(curso.nivel as NivelEducativo || 'PRIMARIA');
      this.gradosSeleccionados.set([...curso.gradoIds]);
    } else {
      this.form.reset({
        nivel: 'PRIMARIA',
        profesorId: null
      });

      this.nivelModal.set('PRIMARIA');
      this.gradosSeleccionados.set([]);
    }

    this.modalVisible.set(true);
  }

  cerrarModal(): void {
    this.modalVisible.set(false);
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    const valores = this.form.getRawValue();

    const datos: CursoForm = {
      codigo: valores.codigo ?? '',
      nombre: valores.nombre ?? '',
      nivel: valores.nivel ?? 'PRIMARIA',
      descripcion: valores.descripcion ?? '',
      horasSemanales: valores.horasSemanales ?? undefined,
      profesorId: valores.profesorId ? Number(valores.profesorId) : null,
      gradoIds: this.gradosSeleccionados()
    };

    (this.editando
      ? this.svc.editar(this.sel()!.id, datos)
      : this.svc.crear(datos)
    ).subscribe({
      next: () => {
        this.notif.success(this.editando ? 'Curso actualizado' : 'Curso registrado');
        this.guardando.set(false);
        this.cerrarModal();
        this.cargar();
      },
      error: (error: unknown) => {
        this.notif.error(getErrorMessage(error));
        this.guardando.set(false);
      }
    });
  }

  confirmarEliminar(curso: Curso): void {
    this.sel.set(curso);
    this.confirmVisible.set(true);
  }

  eliminar(): void {
    const curso = this.sel();
    if (!curso) return;

    this.svc.eliminar(curso.id).subscribe({
      next: () => {
        this.notif.success('Curso eliminado');
        this.confirmVisible.set(false);
        this.cargar();
      },
      error: (error: unknown) =>
        this.notif.error(getErrorMessage(error))
    });
  }

  restaurar(curso: Curso): void {
    this.svc.restaurar(curso.id).subscribe({
      next: () => {
        this.notif.success('Curso restaurado');

        if (this.verEliminados()) {
          this.svc.listarEliminados().subscribe(datos => this.datos.set(datos));
        } else {
          this.cargar();
        }
      },
      error: (error: unknown) =>
        this.notif.error(getErrorMessage(error))
    });
  }

  irPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas()) {
      this.paginaActual.set(pagina);
    }
  }

  toggleEliminados(): void {
    this.verEliminados.update(valor => !valor);
    this.paginaActual.set(1);

    if (this.verEliminados()) {
      this.svc.listarEliminados().subscribe(datos => this.datos.set(datos));
    } else {
      this.cargar();
    }
  }
}