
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

import { CompetenciasService } from '../services/competencias.service';
import {
  Competencia,
  CompetenciaForm
} from '../interfaces/competencia.interface';
import { CursosService } from '../../cursos/services/cursos.service';
import { GradosService } from '../../grados/services/grados.service';
import { Curso } from '../../cursos/interfaces/curso.interface';
import { Grado } from '../../grados/interfaces/grado.interface';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { NivelEducativo } from '../../../shared/interfaces';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (isRecord(error)) {
    const errorBody = error['error'];

    if (isRecord(errorBody)) {
      const nestedMessage = errorBody['error'];
      const message = errorBody['message'];

      if (typeof nestedMessage === 'string') {
        return nestedMessage;
      }

      if (typeof message === 'string') {
        return message;
      }
    }

    const message = error['message'];

    if (typeof message === 'string') {
      return message;
    }
  }

  return 'Error al guardar';
}

@Component({
  selector: 'app-competencias',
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
      <h2>🎯 Competencias</h2>
      <p>Asociadas a cursos por nivel y grado</p>
    </div>
    <div class="d-flex gap-2">
      <button class="btn btn-outline btn-sm" (click)="toggleEliminados()">
        {{ verEliminados() ? 'Ver activos' : '🗑️ Eliminados' }}
      </button>
      <button class="btn btn-primary" (click)="abrirModal()">+ Nueva Competencia</button>
    </div>
  </div>

  <div class="filter-bar">
    <div class="form-group">
      <label for="competenciaFiltroNivel">Nivel</label>
      <select id="competenciaFiltroNivel" class="form-control"
        [(ngModel)]="filtro.nivel" (change)="onFiltroNivelChange()">
        <option value="">Todos</option>
        <option value="INICIAL">Inicial</option>
        <option value="PRIMARIA">Primaria</option>
        <option value="SECUNDARIA">Secundaria</option>
      </select>
    </div>

    <div class="form-group">
      <label for="competenciaFiltroCurso">Curso</label>
      <select id="competenciaFiltroCurso" class="form-control"
        [(ngModel)]="filtro.cursoId" (change)="aplicarFiltros()">
        <option value="">Todos los cursos</option>
        @for (c of cursosParaFiltro(); track c.id) {
          <option [value]="c.id">{{ c.nombre }}</option>
        }
      </select>
    </div>

    <button class="btn btn-outline btn-sm" (click)="limpiarFiltros()">✕ Limpiar</button>
  </div>

  <div class="card">
    @if (datosFiltrados().length === 0) {
      <div class="empty-state">
        <div class="empty-icon">🎯</div>
        <p>No se encontraron competencias para los filtros seleccionados</p>
        <button class="btn btn-primary" (click)="abrirModal()" *ngIf="!verEliminados()">+ Registrar competencia</button>
      </div>
    } @else {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Competencia</th>
              <th>Curso</th>
              <th>Nivel</th>
              <th>Grados</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (c of datosPaginados(); track c.id) {
              <tr>
                <td>
                  <code style="font-size:12px;background:#f0f4f8;padding:2px 6px;border-radius:4px">{{ c.codigo }}</code>
                </td>
                <td>
                  <strong>{{ c.nombre }}</strong>
                  @if (c.descripcion) {
                    <br><span class="text-muted text-sm">{{ c.descripcion }}</span>
                  }
                </td>
                <td class="text-sm">{{ getNombreCurso(c.cursoId) }}</td>
                <td>
                  <span class="badge badge-{{ c.nivel.toLowerCase() }}">{{ c.nivel }}</span>
                </td>
                <td class="text-sm">{{ c.gradoIds.length }} grado(s)</td>
                <td>
                  <span class="badge badge-{{ c.estado.toLowerCase() }}">{{ c.estado }}</span>
                </td>
                <td>
                  <div class="acciones">
                    @if (c.estado !== 'ELIMINADO') {
                      <button class="btn btn-outline btn-sm btn-icon"
                        title="Editar" (click)="abrirModal(c)">✏️</button>
                      <button class="btn btn-danger btn-sm btn-icon"
                        title="Eliminar" (click)="confirmarEliminar(c)">🗑️</button>
                    } @else {
                      <button class="btn btn-success btn-sm"
                        (click)="restaurar(c)">↩️ Restaurar</button>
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
          <button class="page-btn" (click)="irPagina(paginaActual()-1)"
            [disabled]="paginaActual()===1">‹</button>
          @for (p of paginas(); track p) {
            <button class="page-btn" [class.active]="p===paginaActual()"
              (click)="irPagina(p)">{{ p }}</button>
          }
          <button class="page-btn" (click)="irPagina(paginaActual()+1)"
            [disabled]="paginaActual()===totalPaginas()">›</button>
        </div>
      }

      <p class="text-muted text-sm mt-4" style="text-align:center">
        {{ datosFiltrados().length }} competencia(s)
      </p>
    }
  </div>
</div>

@if (modalVisible()) {
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>{{ editando ? '✏️ Editar Competencia' : '+ Nueva Competencia' }}</h3>
        <button class="btn-close-modal" (click)="cerrarModal()">×</button>
      </div>

      <form [formGroup]="form" (ngSubmit)="guardar()">
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group">
              <label for="competenciaCodigo">Código *</label>
              <input id="competenciaCodigo" class="form-control"
                formControlName="codigo" placeholder="Ej: PRI-MAT-C1" />
              @if (form.get('codigo')?.invalid && form.get('codigo')?.touched) {
                <span class="form-error">Requerido</span>
              }
            </div>

            <div class="form-group">
              <label for="competenciaNivel">Nivel *</label>
              <select id="competenciaNivel" class="form-control"
                formControlName="nivel" (change)="onModalNivelChange()">
                <option value="INICIAL">Inicial</option>
                <option value="PRIMARIA">Primaria</option>
                <option value="SECUNDARIA">Secundaria</option>
              </select>
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <label for="competenciaNombre">Nombre de la Competencia *</label>
              <input id="competenciaNombre" class="form-control"
                formControlName="nombre"
                placeholder="Ej: Resuelve problemas de cantidad" />
              @if (form.get('nombre')?.invalid && form.get('nombre')?.touched) {
                <span class="form-error">Requerido</span>
              }
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <label for="competenciaDescripcion">Descripción</label>
              <textarea id="competenciaDescripcion" class="form-control"
                formControlName="descripcion" rows="2"></textarea>
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <label for="competenciaCurso">Curso / Área Curricular *</label>
              <select id="competenciaCurso" class="form-control"
                formControlName="cursoId">
                <option value="">Seleccionar curso</option>
                @for (c of cursosParaModal(); track c.id) {
                  <option [value]="c.id">{{ c.nombre }}</option>
                }
              </select>
              @if (form.get('cursoId')?.invalid && form.get('cursoId')?.touched) {
                <span class="form-error">Seleccione un curso</span>
              }
            </div>

            <div class="form-group" style="grid-column:1/-1">
              <span class="form-label">Grados aplicables</span>
              <div style="display:flex;flex-wrap:wrap;gap:8px;padding:10px;background:#f7fafc;border-radius:8px;border:1px solid #e2e8f0">
                @for (g of gradosParaModal(); track g.id) {
                  <label
                    style="display:flex;align-items:center;gap:5px;font-size:13px;cursor:pointer;padding:4px 8px;border-radius:4px"
                    [style.background]="gradoSeleccionado(g.id) ? '#BEE3F8' : 'transparent'">
                    <input type="checkbox"
                      [checked]="gradoSeleccionado(g.id)"
                      (change)="toggleGrado(g.id, $event)" />
                    {{ g.nombre }}
                  </label>
                }
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-outline"
            (click)="cerrarModal()">Cancelar</button>
          <button type="submit" class="btn btn-primary"
            [disabled]="guardando()">
            {{ guardando() ? 'Guardando...' : (editando ? 'Actualizar' : 'Guardar') }}
          </button>
        </div>
      </form>
    </div>
  </div>
}

<app-confirm-dialog
  [visible]="confirmVisible()"
  titulo="Eliminar Competencia"
  [mensaje]="'¿Eliminar la competencia ' + (sel()?.nombre||'') + '?'"
  tipo="danger"
  (confirmado)="eliminar()"
  (cancelado)="confirmVisible.set(false)" />
  `
})
export class CompetenciasComponent implements OnInit {
  private readonly svc = inject(CompetenciasService);
  private readonly cursosSvc = inject(CursosService);
  private readonly gradosSvc = inject(GradosService);
  private readonly notif = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  verEliminados = signal(false);
  modalVisible = signal(false);
  confirmVisible = signal(false);
  guardando = signal(false);

  editando = false;
  sel = signal<Competencia | null>(null);

  paginaActual = signal(1);
  pageSize = 12;

  filtro: {
    nivel: NivelEducativo | '';
    cursoId: number | '';
  } = {
    nivel: '',
    cursoId: ''
  };

  datos = signal<Competencia[]>([]);
  cursos = signal<Curso[]>([]);
  grados = signal<Grado[]>([]);
  gradosSeleccionados = signal<number[]>([]);
  nivelModal = signal<NivelEducativo>('PRIMARIA');

  form = this.fb.group({
    codigo: ['', Validators.required],
    nombre: ['', Validators.required],
    descripcion: [''],
    cursoId: [null as number | null, Validators.required],
    nivel: ['PRIMARIA' as NivelEducativo, Validators.required]
  });

  datosFiltrados = computed(() => {
    let lista = this.datos();

    if (this.filtro.nivel) {
      lista = lista.filter(c => c.nivel === this.filtro.nivel);
    }

    if (this.filtro.cursoId) {
      lista = lista.filter(
        c => c.cursoId === Number(this.filtro.cursoId)
      );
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
    return this.datosFiltrados().slice(
      inicio,
      inicio + this.pageSize
    );
  });

  cursosParaFiltro = computed(() => {
    if (!this.filtro.nivel) {
      return this.cursos().filter(c => c.estado === 'ACTIVO');
    }

    return this.cursos().filter(
      c => c.nivel === this.filtro.nivel && c.estado === 'ACTIVO'
    );
  });

  cursosParaModal = computed(() =>
    this.cursos().filter(
      c => c.nivel === this.nivelModal() && c.estado === 'ACTIVO'
    )
  );

  gradosParaModal = computed(() =>
    this.grados().filter(
      g => g.nivel === this.nivelModal() && g.estado === 'ACTIVO'
    )
  );

  ngOnInit(): void {
    this.cargar();

    this.cursosSvc.listar().subscribe(d => this.cursos.set(d));
    this.gradosSvc.listarGrados().subscribe(d => this.grados.set(d));

    this.form.get('nivel')!.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => {
        this.nivelModal.set(value ?? 'PRIMARIA');
        this.form.patchValue(
          { cursoId: null },
          { emitEvent: false }
        );
        this.gradosSeleccionados.set([]);
      });
  }

  cargar(): void {
    this.svc.listar().subscribe(d => this.datos.set(d));
  }

  onFiltroNivelChange(): void {
    this.filtro.cursoId = '';
    this.aplicarFiltros();
  }

  aplicarFiltros(): void {
    this.paginaActual.set(1);
  }

  limpiarFiltros(): void {
    this.filtro = {
      nivel: '',
      cursoId: ''
    };
    this.paginaActual.set(1);
  }

  onModalNivelChange(): void {
    this.nivelModal.set(
      this.form.get('nivel')?.value ?? 'PRIMARIA'
    );
    this.form.patchValue({ cursoId: null });
    this.gradosSeleccionados.set([]);
  }

  gradoSeleccionado(id: number): boolean {
    return this.gradosSeleccionados().includes(id);
  }

  toggleGrado(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;

    this.gradosSeleccionados.update(lista =>
      checked
        ? [...lista, id]
        : lista.filter(item => item !== id)
    );
  }

  getNombreCurso(id: number): string {
    return this.cursos().find(c => c.id === id)?.nombre || '—';
  }

  abrirModal(competencia?: Competencia): void {
    this.editando = !!competencia;
    this.sel.set(competencia ?? null);

    if (competencia) {
      this.form.patchValue({
        codigo: competencia.codigo,
        nombre: competencia.nombre,
        descripcion: competencia.descripcion ?? '',
        cursoId: competencia.cursoId,
        nivel: competencia.nivel
      });

      this.nivelModal.set(competencia.nivel);
      this.gradosSeleccionados.set([...competencia.gradoIds]);
    } else {
      this.form.reset({
        codigo: '',
        nombre: '',
        descripcion: '',
        cursoId: null,
        nivel: 'PRIMARIA'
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

    const valores = this.form.getRawValue();

    if (valores.cursoId === null || valores.nivel === null) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);

    const datos: CompetenciaForm = {
      codigo: valores.codigo?.trim() ?? '',
      nombre: valores.nombre?.trim() ?? '',
      descripcion: valores.descripcion ?? '',
      cursoId: Number(valores.cursoId),
      nivel: valores.nivel
    };

    const solicitud = this.editando
      ? this.svc.editar(this.sel()!.id, datos)
      : this.svc.crear(datos);

    solicitud.subscribe({
      next: () => {
        this.notif.success(
          this.editando
            ? 'Competencia actualizada'
            : 'Competencia registrada'
        );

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

  confirmarEliminar(competencia: Competencia): void {
    this.sel.set(competencia);
    this.confirmVisible.set(true);
  }

  eliminar(): void {
    const competencia = this.sel();

    if (!competencia) {
      return;
    }

    this.svc.eliminar(competencia.id).subscribe({
      next: () => {
        this.notif.success('Competencia eliminada');
        this.confirmVisible.set(false);
        this.cargar();
      },
      error: (error: Error) => this.notif.error(error.message)
    });
  }

  restaurar(competencia: Competencia): void {
    this.svc.restaurar(competencia.id).subscribe({
      next: () => {
        this.notif.success('Competencia restaurada');

        if (this.verEliminados()) {
          this.svc.listarEliminados().subscribe(
            datos => this.datos.set(datos)
          );
        } else {
          this.cargar();
        }
      },
      error: (error: Error) => this.notif.error(error.message)
    });
  }

  irPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas()) {
      this.paginaActual.set(pagina);
    }
  }

  toggleEliminados(): void {
    this.verEliminados.update(value => !value);
    this.paginaActual.set(1);

    if (this.verEliminados()) {
      this.svc.listarEliminados().subscribe(
        datos => this.datos.set(datos)
      );
    } else {
      this.cargar();
    }
  }
}
