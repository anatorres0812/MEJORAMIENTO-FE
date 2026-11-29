
import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { GradosService } from '../services/grados.service';
import { Grado, Seccion } from '../interfaces/grado.interface';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { NivelEducativo } from '../../../shared/interfaces';


function normalizarTurno(valor: unknown): 'MANANA' | 'TARDE' | 'NOCHE' {
  const turno = String(valor ?? '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toUpperCase()
    .trim();

  if (turno === 'TARDE') return 'TARDE';
  if (turno === 'NOCHE') return 'NOCHE';
  return 'MANANA';
}

@Component({
  selector: 'app-grados',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2>🏫 Grados y Secciones</h2>
          <p>Organización académica por nivel educativo</p>
        </div>
      </div>

      <div class="tabs">
        <button
          type="button"
          class="tab-btn"
          [class.active]="tabActiva() === 'grados'"
          (click)="tabActiva.set('grados')">
          📐 Grados ({{ gradosActivos().length }})
        </button>

        <button
          type="button"
          class="tab-btn"
          [class.active]="tabActiva() === 'secciones'"
          (click)="tabActiva.set('secciones')">
          🏷️ Secciones ({{ seccionesActivas().length }})
        </button>
      </div>

      <!-- GRADOS -->
      @if (tabActiva() === 'grados') {
        <div class="page-header" style="margin-bottom:16px">
          <div class="d-flex gap-2">
            <select
              class="form-control"
              style="width:180px"
              aria-label="Filtrar grados por nivel"
              [(ngModel)]="filtroNivel"
              (change)="cargarGrados()">
              <option value="">Todos los niveles</option>
              <option value="INICIAL">Inicial</option>
              <option value="PRIMARIA">Primaria</option>
              <option value="SECUNDARIA">Secundaria</option>
            </select>

            <button
              type="button"
              class="btn btn-outline btn-sm"
              (click)="toggleEliminadosG()">
              {{ verEliminadosG() ? 'Ver activos' : '🗑️ Eliminados' }}
            </button>
          </div>

          <button
            type="button"
            class="btn btn-primary"
            (click)="abrirModalGrado()">
            + Nuevo Grado
          </button>
        </div>

        <div class="card">
          @if (gradosFiltrados().length === 0) {
            <div class="empty-state">
              <div class="empty-icon">🏫</div>
              <p>No hay grados</p>
            </div>
          } @else {
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Nivel</th>
                    <th>Orden</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  @for (g of gradosFiltrados(); track g.id) {
                    <tr>
                      <td><strong>{{ g.nombre }}</strong></td>
                      <td>
                        <span class="badge badge-{{ g.nivel.toLowerCase() }}">
                          {{ g.nivel }}
                        </span>
                      </td>
                      <td>{{ g.orden }}</td>
                      <td>
                        <span class="badge badge-{{ g.estado.toLowerCase() }}">
                          {{ g.estado }}
                        </span>
                      </td>
                      <td>
                        <div class="acciones">
                          @if (g.estado !== 'ELIMINADO') {
                            <button
                              type="button"
                              class="btn btn-outline btn-sm btn-icon"
                              aria-label="Editar grado"
                              (click)="abrirModalGrado(g)">
                              ✏️
                            </button>

                            <button
                              type="button"
                              class="btn btn-danger btn-sm btn-icon"
                              aria-label="Eliminar grado"
                              (click)="confirmarEliminarG(g)">
                              🗑️
                            </button>
                          } @else {
                            <button
                              type="button"
                              class="btn btn-success btn-sm"
                              (click)="restaurarGrado(g)">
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
          }
        </div>
      }

      <!-- SECCIONES -->
      @if (tabActiva() === 'secciones') {
        <div class="page-header" style="margin-bottom:16px">
          <div class="d-flex gap-2">
            <select
              class="form-control"
              style="width:200px"
              aria-label="Filtrar secciones por grado"
              [(ngModel)]="filtroGradoS"
              (change)="cargarSecciones()">
              <option value="">Todos los grados</option>

              @for (g of gradosActivos(); track g.id) {
                <option [value]="g.id">
                  {{ g.nombre }} ({{ g.nivel }})
                </option>
              }
            </select>

            <button
              type="button"
              class="btn btn-outline btn-sm"
              (click)="toggleEliminadosS()">
              {{ verEliminadosS() ? 'Ver activos' : '🗑️ Eliminados' }}
            </button>
          </div>

          <button
            type="button"
            class="btn btn-primary"
            (click)="abrirModalSeccion()">
            + Nueva Sección
          </button>
        </div>

        <div class="card">
          @if (seccionesFiltradas().length === 0) {
            <div class="empty-state">
              <div class="empty-icon">🏷️</div>
              <p>No hay secciones</p>
            </div>
          } @else {
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Sección</th>
                    <th>Grado</th>
                    <th>Nivel</th>
                    <th>Turno</th>
                    <th>Capacidad</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  @for (s of seccionesFiltradas(); track s.id) {
                    <tr>
                      <td><strong>{{ s.nombre }}</strong></td>
                      <td>{{ s.gradoNombre || 'Sin grado asignado' }}</td>
                      <td>
                        <span class="badge badge-{{ s.nivel?.toLowerCase() }}">
                          {{ s.nivel || 'No definido' }}
                        </span>
                      </td>
                      <td>{{ s.turno }}</td>
                      <td>{{ s.capacidad }}</td>
                      <td>
                        <span class="badge badge-{{ s.estado.toLowerCase() }}">
                          {{ s.estado }}
                        </span>
                      </td>
                      <td>
                        <div class="acciones">
                          @if (s.estado !== 'ELIMINADO') {
                            <button
                              type="button"
                              class="btn btn-outline btn-sm btn-icon"
                              aria-label="Editar sección"
                              (click)="abrirModalSeccion(s)">
                              ✏️
                            </button>

                            <button
                              type="button"
                              class="btn btn-danger btn-sm btn-icon"
                              aria-label="Eliminar sección"
                              (click)="confirmarEliminarS(s)">
                              🗑️
                            </button>
                          } @else {
                            <button
                              type="button"
                              class="btn btn-success btn-sm"
                              (click)="restaurarSeccion(s)">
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
          }
        </div>
      }
    </div>

    <!-- MODAL GRADO -->
    @if (modalGradoVisible()) {
      <div class="modal-overlay">
        <div class="modal" style="max-width:440px">
          <div class="modal-header">
            <h3>{{ editandoG ? 'Editar Grado' : '+ Nuevo Grado' }}</h3>

            <button
              type="button"
              class="btn-close-modal"
              aria-label="Cerrar"
              (click)="cerrarModalGrado()">
              ×
            </button>
          </div>

          <form [formGroup]="formGrado" (ngSubmit)="guardarGrado()">
            <div class="modal-body">
              <div class="form-grid form-grid-2">
                <div class="form-group">
                  <label for="gradoNombre">Nombre *</label>
                  <input
                    id="gradoNombre"
                    class="form-control"
                    formControlName="nombre"
                    placeholder="Ej: 1° Primaria" />

                  @if (formGrado.controls.nombre.touched &&
                       formGrado.controls.nombre.invalid) {
                    <small class="text-danger">El nombre es obligatorio.</small>
                  }
                </div>

                <div class="form-group">
                  <label for="gradoNivel">Nivel *</label>
                  <select
                    id="gradoNivel"
                    class="form-control"
                    formControlName="nivel">
                    <option value="INICIAL">Inicial</option>
                    <option value="PRIMARIA">Primaria</option>
                    <option value="SECUNDARIA">Secundaria</option>
                  </select>
                </div>

                <div class="form-group">
                  <label for="gradoOrden">Orden</label>
                  <input
                    id="gradoOrden"
                    class="form-control"
                    type="number"
                    formControlName="orden"
                    min="1" />
                </div>

                <div class="form-group">
                  <label for="gradoDescripcion">Descripción</label>
                  <input
                    id="gradoDescripcion"
                    class="form-control"
                    formControlName="descripcion" />
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-outline"
                (click)="cerrarModalGrado()">
                Cancelar
              </button>

              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="formGrado.invalid">
                {{ editandoG ? 'Actualizar' : 'Guardar' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- MODAL SECCIÓN -->
    @if (modalSeccionVisible()) {
      <div class="modal-overlay">
        <div class="modal" style="max-width:440px">
          <div class="modal-header">
            <h3>{{ editandoS ? 'Editar Sección' : '+ Nueva Sección' }}</h3>

            <button
              type="button"
              class="btn-close-modal"
              aria-label="Cerrar"
              (click)="cerrarModalSeccion()">
              ×
            </button>
          </div>

          <form [formGroup]="formSeccion" (ngSubmit)="guardarSeccion()">
            <div class="modal-body">
              <div class="form-grid form-grid-2">
                <div class="form-group">
                  <label for="seccionNombre">Nombre *</label>
                  <input
                    id="seccionNombre"
                    class="form-control"
                    formControlName="nombre"
                    placeholder="Ej: A, B, C" />

                  @if (formSeccion.controls.nombre.touched &&
                       formSeccion.controls.nombre.invalid) {
                    <small class="text-danger">El nombre es obligatorio.</small>
                  }
                </div>

                <div class="form-group">
                  <label for="seccionGrado">Grado *</label>
                  <select
                    id="seccionGrado"
                    class="form-control"
                    formControlName="gradoId">
                    <option [ngValue]="null">Seleccionar grado</option>

                    @for (g of gradosActivos(); track g.id) {
                      <option [ngValue]="g.id">
                        {{ g.nombre }} ({{ g.nivel }})
                      </option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label for="seccionTurno">Turno *</label>
                  <select
                    id="seccionTurno"
                    class="form-control"
                    formControlName="turno">
                    <option value="MANANA">Mañana</option>
                    <option value="TARDE">Tarde</option>
                    <option value="NOCHE">Noche</option>
                  </select>
                </div>

                <div class="form-group">
                  <label for="seccionCapacidad">Capacidad</label>
                  <input
                    id="seccionCapacidad"
                    class="form-control"
                    type="number"
                    formControlName="capacidad"
                    min="1" />
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-outline"
                (click)="cerrarModalSeccion()">
                Cancelar
              </button>

              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="formSeccion.invalid">
                {{ editandoS ? 'Actualizar' : 'Guardar' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- CONFIRMACIONES -->
    <app-confirm-dialog
      [visible]="confirmVG()"
      titulo="Eliminar Grado"
      [mensaje]="'¿Eliminar el grado ' + (selG()?.nombre || '') + '?'"
      tipo="danger"
      (confirmado)="eliminarGrado()"
      (cancelado)="confirmVG.set(false)" />

    <app-confirm-dialog
      [visible]="confirmVS()"
      titulo="Eliminar Sección"
      [mensaje]="'¿Eliminar la sección ' + (selS()?.nombre || '') + '?'"
      tipo="danger"
      (confirmado)="eliminarSeccion()"
      (cancelado)="confirmVS.set(false)" />
  `,
})
export class GradosComponent implements OnInit {
  private readonly svc = inject(GradosService);
  private readonly notif = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  tabActiva = signal<'grados' | 'secciones'>('grados');

  verEliminadosG = signal(false);
  verEliminadosS = signal(false);

  modalGradoVisible = signal(false);
  modalSeccionVisible = signal(false);

  confirmVG = signal(false);
  confirmVS = signal(false);

  editandoG = false;
  editandoS = false;

  selG = signal<Grado | null>(null);
  selS = signal<Seccion | null>(null);

  filtroNivel = '';
  filtroGradoS: number | '' = '';

  grados = signal<Grado[]>([]);
  secciones = signal<Seccion[]>([]);

  formGrado = this.fb.nonNullable.group({
    nombre: ['', Validators.required],
    nivel: ['PRIMARIA', Validators.required],
    orden: [1, [Validators.required, Validators.min(1)]],
    descripcion: [''],
    estado: ['ACTIVO'],
  });

  formSeccion = this.fb.group({
    nombre: this.fb.nonNullable.control('', Validators.required),
    gradoId: this.fb.control<number | null>(null, Validators.required),
    turno: this.fb.nonNullable.control<'MANANA' | 'TARDE' | 'NOCHE'>(
      'MANANA',
      Validators.required
    ),
    capacidad: this.fb.nonNullable.control(30, [
      Validators.required,
      Validators.min(1),
    ]),
    estado: this.fb.nonNullable.control('ACTIVO'),
  });

  gradosActivos = computed(() =>
    this.grados().filter(grado => grado.estado === 'ACTIVO')
  );

  gradosFiltrados = computed(() => {
    let lista = this.grados();

    if (this.filtroNivel) {
      lista = lista.filter(grado => grado.nivel === this.filtroNivel);
    }

    return this.verEliminadosG()
      ? lista.filter(grado => grado.estado === 'ELIMINADO')
      : lista.filter(grado => grado.estado !== 'ELIMINADO');
  });

  seccionesActivas = computed(() =>
    this.secciones().filter(seccion => seccion.estado === 'ACTIVO')
  );

  seccionesFiltradas = computed(() => {
    let lista = this.secciones();

    if (this.filtroGradoS !== '') {
      lista = lista.filter(
        seccion => seccion.gradoId === Number(this.filtroGradoS)
      );
    }

    return this.verEliminadosS()
      ? lista.filter(seccion => seccion.estado === 'ELIMINADO')
      : lista.filter(seccion => seccion.estado !== 'ELIMINADO');
  });

  ngOnInit(): void {
    this.cargarGrados();
    this.cargarSecciones();
  }

  private obtenerMensajeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body: unknown = error.error;

      if (typeof body === 'object' && body !== null) {
        const response = body as Record<string, unknown>;

        if (typeof response['error'] === 'string') {
          return response['error'];
        }

        if (typeof response['message'] === 'string') {
          return response['message'];
        }
      }

      return error.message || 'Error de comunicación con el servidor.';
    }

    return error instanceof Error
      ? error.message
      : 'Ocurrió un error inesperado.';
  }

  cargarGrados(): void {
    const nivel = this.filtroNivel
      ? this.filtroNivel as NivelEducativo
      : undefined;

    if (this.verEliminadosG()) {
      this.svc.listarGradosEliminados().subscribe({
        next: data => this.grados.set(data),
        error: error => this.notif.error(this.obtenerMensajeError(error)),
      });
      return;
    }

    this.svc.listarGrados(nivel).subscribe({
      next: data => this.grados.set(data),
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  cargarSecciones(): void {
    const gradoId = this.filtroGradoS !== ''
      ? Number(this.filtroGradoS)
      : undefined;

    if (this.verEliminadosS()) {
      this.svc.listarSeccionesEliminadas().subscribe({
        next: data => {
          const filtradas = gradoId
            ? data.filter(seccion => seccion.gradoId === gradoId)
            : data;
          this.secciones.set(filtradas);
        },
        error: error => this.notif.error(this.obtenerMensajeError(error)),
      });
      return;
    }

    this.svc.listarSecciones(gradoId).subscribe({
      next: data => this.secciones.set(data),
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  abrirModalGrado(grado?: Grado): void {
    this.editandoG = !!grado;
    this.selG.set(grado ?? null);

    if (grado) {
      this.formGrado.patchValue({
        nombre: grado.nombre,
        nivel: grado.nivel,
        orden: grado.orden,
        descripcion: grado.descripcion ?? '',
        estado: grado.estado,
      });
    } else {
      this.formGrado.reset({
        nombre: '',
        nivel: 'PRIMARIA',
        orden: 1,
        descripcion: '',
        estado: 'ACTIVO',
      });
    }

    this.modalGradoVisible.set(true);
  }

  cerrarModalGrado(): void {
    this.modalGradoVisible.set(false);
    this.selG.set(null);
    this.formGrado.reset({
      nombre: '',
      nivel: 'PRIMARIA',
      orden: 1,
      descripcion: '',
      estado: 'ACTIVO',
    });
  }

  guardarGrado(): void {
    if (this.formGrado.invalid) {
      this.formGrado.markAllAsTouched();
      return;
    }

    const selected = this.selG();

    if (this.editandoG && !selected) {
      this.notif.error('No se encontró el grado que deseas actualizar.');
      return;
    }

    const values = this.formGrado.getRawValue();

    const data: Partial<Grado> = {
      nombre: values.nombre.trim(),
      nivel: values.nivel as NivelEducativo,
      orden: Number(values.orden),
      descripcion: values.descripcion.trim() || undefined,
      estado: values.estado as Grado['estado'],
    };

    const request = this.editandoG && selected
      ? this.svc.editarGrado(selected.id, data)
      : this.svc.crearGrado(data);

    request.subscribe({
      next: () => {
        this.notif.success(
          this.editandoG ? 'Grado actualizado' : 'Grado creado'
        );
        this.cerrarModalGrado();
        this.cargarGrados();
      },
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  confirmarEliminarG(grado: Grado): void {
    this.selG.set(grado);
    this.confirmVG.set(true);
  }

  eliminarGrado(): void {
    const grado = this.selG();

    if (!grado) {
      this.notif.error('Selecciona un grado para eliminar.');
      this.confirmVG.set(false);
      return;
    }

    this.svc.eliminarGrado(grado.id).subscribe({
      next: () => {
        this.notif.success('Grado eliminado');
        this.confirmVG.set(false);
        this.selG.set(null);
        this.cargarGrados();
      },
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  restaurarGrado(grado: Grado): void {
    this.svc.restaurarGrado(grado.id).subscribe({
      next: () => {
        this.notif.success('Grado restaurado');
        this.cargarGrados();
      },
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  abrirModalSeccion(seccion?: Seccion): void {
    this.editandoS = !!seccion;
    this.selS.set(seccion ?? null);

    if (seccion) {
      this.formSeccion.patchValue({
        nombre: seccion.nombre,
        gradoId: seccion.gradoId,
        turno: normalizarTurno(seccion.turno),
        capacidad: seccion.capacidad,
        estado: seccion.estado,
      });
    } else {
      this.formSeccion.reset({
        nombre: '',
        gradoId: null,
        turno: 'MANANA',
        capacidad: 30,
        estado: 'ACTIVO',
      });
    }

    this.modalSeccionVisible.set(true);
  }

  cerrarModalSeccion(): void {
    this.modalSeccionVisible.set(false);
    this.selS.set(null);
    this.formSeccion.reset({
      nombre: '',
      gradoId: null,
      turno: 'MANANA',
      capacidad: 30,
      estado: 'ACTIVO',
    });
  }

  guardarSeccion(): void {
    if (this.formSeccion.invalid) {
      this.formSeccion.markAllAsTouched();
      return;
    }

    const selected = this.selS();

    if (this.editandoS && !selected) {
      this.notif.error('No se encontró la sección que deseas actualizar.');
      return;
    }

    const values = this.formSeccion.getRawValue();

    if (values.gradoId === null) {
      this.notif.error('Debes seleccionar un grado.');
      return;
    }

    const data: Partial<Seccion> = {
      nombre: values.nombre.trim(),
      gradoId: Number(values.gradoId),
      turno: values.turno,
      capacidad: Number(values.capacidad),
      estado: values.estado as Seccion['estado'],
    };

    const request = this.editandoS && selected
      ? this.svc.editarSeccion(selected.id, data)
      : this.svc.crearSeccion(data);

    request.subscribe({
      next: () => {
        this.notif.success(
          this.editandoS ? 'Sección actualizada' : 'Sección creada'
        );
        this.cerrarModalSeccion();
        this.cargarSecciones();
      },
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  confirmarEliminarS(seccion: Seccion): void {
    this.selS.set(seccion);
    this.confirmVS.set(true);
  }

  eliminarSeccion(): void {
    const seccion = this.selS();

    if (!seccion) {
      this.notif.error('Selecciona una sección para eliminar.');
      this.confirmVS.set(false);
      return;
    }

    this.svc.eliminarSeccion(seccion.id).subscribe({
      next: () => {
        this.notif.success('Sección eliminada');
        this.confirmVS.set(false);
        this.selS.set(null);
        this.cargarSecciones();
      },
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  restaurarSeccion(seccion: Seccion): void {
    this.svc.restaurarSeccion(seccion.id).subscribe({
      next: () => {
        this.notif.success('Sección restaurada');
        this.cargarSecciones();
      },
      error: error => this.notif.error(this.obtenerMensajeError(error)),
    });
  }

  toggleEliminadosG(): void {
    this.verEliminadosG.update(value => !value);
    this.cargarGrados();
  }

  toggleEliminadosS(): void {
    this.verEliminadosS.update(value => !value);
    this.cargarSecciones();
  }
}
