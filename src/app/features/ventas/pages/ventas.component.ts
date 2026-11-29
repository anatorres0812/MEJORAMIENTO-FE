import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { VentasService } from '../services/ventas.service';
import {
  Venta,
  VentaForm,
  ConceptoVenta,
  MetodoPago,
  EstadoPago
} from '../interfaces/venta.interface';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { formatCurrency, formatDate, todayLocalDate } from '../../../shared/utils/helpers';

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, ConfirmDialogComponent],
  template: `
<div class="page-container">
  <div class="page-header">
    <div>
      <h2>💰 Ventas y Cobros</h2>
      <p>Gestión de cobros: pensiones, matrículas, uniformes y útiles</p>
    </div>
    <div class="d-flex gap-2">
      <button class="btn btn-outline btn-sm" (click)="toggleEliminados()">
        {{ verEliminados() ? 'Ver activos' : '🗑️ Eliminados' }}
      </button>
      <button class="btn btn-primary" (click)="abrirModal()">+ Registrar Cobro</button>
    </div>
  </div>

  <!-- Resumen rápido -->
  @if (!verEliminados()) {
    <div class="card" style="display:flex;gap:24px;padding:16px 20px;margin-bottom:20px;flex-wrap:wrap">
      <div>
        <span style="font-size:13px;color:#4b5568">Cobrado (PAGADO)</span>
        <h3 style="margin:4px 0 0;color:#276749">{{ fmt(totalCobrado()) }}</h3>
      </div>
      <div>
        <span style="font-size:13px;color:#4b5568">Pendiente</span>
        <h3 style="margin:4px 0 0;color:#b45309">{{ fmt(totalPendiente()) }}</h3>
      </div>
      <div>
        <span style="font-size:13px;color:#4b5568">Registros activos</span>
        <h3 style="margin:4px 0 0">{{ datosFiltrados().length }}</h3>
      </div>
    </div>
  }

  <div class="card">
    @if (datosFiltrados().length === 0) {
      <div class="empty-state">
        <div class="empty-icon">💰</div>
        <p>No hay cobros registrados</p>
        <button class="btn btn-primary" (click)="abrirModal()" *ngIf="!verEliminados()">+ Registrar primer cobro</button>
      </div>
    } @else {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Código</th><th>Estudiante</th><th>Concepto</th><th>Monto</th>
              <th>Pago</th><th>Método</th><th>Fecha</th><th>Estado</th><th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (v of datosFiltrados(); track v.id) {
              <tr>
                <td><code style="font-size:12px;background:#f0f4f8;padding:2px 6px;border-radius:4px">{{ v.codigo }}</code></td>
                <td><strong>{{ v.estudianteNombre }}</strong></td>
                <td>{{ v.concepto }}</td>
                <td><strong>{{ fmt(v.monto) }}</strong></td>
                <td>
                  <span class="badge"
                    [style.background]="colorEstadoPago(v.estadoPago).bg"
                    [style.color]="colorEstadoPago(v.estadoPago).fg">
                    {{ v.estadoPago }}
                  </span>
                </td>
                <td class="text-sm">{{ v.metodoPago }}</td>
                <td>{{ fmtDate(v.fecha) }}</td>
                <td><span class="badge badge-{{ v.estado.toLowerCase() }}">{{ v.estado }}</span></td>
                <td>
                  <div class="acciones">
                    @if (v.estado !== 'ELIMINADO') {
                      <button class="btn btn-outline btn-sm btn-icon" title="Editar" (click)="abrirModal(v)">✏️</button>
                      <button class="btn btn-danger btn-sm btn-icon" title="Eliminar" (click)="confirmarEliminar(v)">🗑️</button>
                    } @else {
                      <button class="btn btn-success btn-sm" (click)="restaurar(v)">↩️ Restaurar</button>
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
</div>

@if (modalVisible()) {
  <div class="modal-overlay">
    <div class="modal" style="max-width:560px">
      <div class="modal-header">
        <h3>{{ editando ? '✏️ Editar Cobro' : '+ Registrar Cobro' }}</h3>
        <button class="btn-close-modal" (click)="cerrarModal()">×</button>
      </div>
      <form [formGroup]="form" (ngSubmit)="guardar()">
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group">
              <label for="venta-estudiante">Estudiante *</label>
              <input id="venta-estudiante" class="form-control" formControlName="estudianteNombre" placeholder="Nombres y apellidos del estudiante" />
              @if (form.get('estudianteNombre')?.invalid && form.get('estudianteNombre')?.touched) {
                <span class="form-error">Requerido</span>
              }
            </div>
            <div class="form-group">
              <label for="venta-estudiante-id">ID del estudiante</label>
              <input id="venta-estudiante-id" class="form-control" type="number" formControlName="estudianteId" placeholder="0" />
            </div>
            <div class="form-group">
              <label for="venta-concepto">Concepto *</label>
              <select id="venta-concepto" class="form-control" formControlName="concepto">
                <option value="PENSION">Pensión</option>
                <option value="MATRICULA">Matrícula</option>
                <option value="UNIFORME">Uniforme</option>
                <option value="UTILES">Útiles</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div class="form-group">
              <label for="venta-monto">Monto (S/) *</label>
              <input id="venta-monto" class="form-control" type="number" step="0.01" min="0" formControlName="monto" placeholder="0.00" />
              @if (form.get('monto')?.invalid && form.get('monto')?.touched) {
                <span class="form-error">Ingrese un monto válido</span>
              }
            </div>
            <div class="form-group">
              <label for="venta-metodo">Método de pago *</label>
              <select id="venta-metodo" class="form-control" formControlName="metodoPago">
                <option value="EFECTIVO">Efectivo</option>
                <option value="TARJETA">Tarjeta</option>
                <option value="TRANSFERENCIA">Transferencia</option>
                <option value="YAPE">Yape</option>
                <option value="PLIN">Plin</option>
              </select>
            </div>
            <div class="form-group">
              <label for="venta-estado">Estado del pago *</label>
              <select id="venta-estado" class="form-control" formControlName="estadoPago">
                <option value="PAGADO">Pagado</option>
                <option value="PENDIENTE">Pendiente</option>
                <option value="ANULADO">Anulado</option>
              </select>
            </div>
            <div class="form-group">
              <label for="venta-fecha">Fecha *</label>
              <input id="venta-fecha" class="form-control" type="date" formControlName="fecha" />
            </div>
            <div class="form-group" style="grid-column:1/-1">
              <label for="venta-descripcion">Descripción</label>
              <textarea id="venta-descripcion" class="form-control" formControlName="descripcion" rows="2" placeholder="Detalle del cobro (opcional)"></textarea>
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
    </div>
  </div>
}

<app-confirm-dialog [visible]="confirmVisible()" titulo="Eliminar Cobro"
  [mensaje]="'¿Eliminar el cobro ' + (sel()?.codigo||'') + ' de ' + (sel()?.estudianteNombre||'') + '?'"
  tipo="danger" (confirmado)="eliminar()" (cancelado)="confirmVisible.set(false)" />
  `
})
export class VentasComponent implements OnInit {
  private svc = inject(VentasService);
  private notif = inject(NotificationService);
  private fb = inject(FormBuilder);

  verEliminados = signal(false);
  modalVisible = signal(false);
  confirmVisible = signal(false);
  guardando = signal(false);
  editando = false;
  sel = signal<Venta | null>(null);
  datos = signal<Venta[]>([]);

  form = this.fb.group({
    estudianteId: [0, [Validators.required, Validators.min(1)]],
    estudianteNombre: ['', Validators.required],
    concepto: ['PENSION' as ConceptoVenta, Validators.required],
    descripcion: [''],
    monto: [0, [Validators.required, Validators.min(0.01)]],
    metodoPago: ['EFECTIVO' as MetodoPago, Validators.required],
    fecha: [todayLocalDate(), Validators.required],
    estadoPago: ['PAGADO' as EstadoPago, Validators.required]
  });

  datosFiltrados = computed(() => {
    const l = this.datos();
    return this.verEliminados()
      ? l.filter(v => v.estado === 'ELIMINADO')
      : l.filter(v => v.estado !== 'ELIMINADO');
  });

  totalCobrado = computed(() =>
    this.datosFiltrados()
      .filter(v => v.estadoPago === 'PAGADO')
      .reduce((s, v) => s + v.monto, 0)
  );

  totalPendiente = computed(() =>
    this.datosFiltrados()
      .filter(v => v.estadoPago === 'PENDIENTE')
      .reduce((s, v) => s + v.monto, 0)
  );

  ngOnInit(): void {
    this.cargar();
  }

  /** Formats a monetary amount as "S/ 0.00". */
  fmt(amount: number): string { return formatCurrency(amount); }

  /** Formats an ISO date string as dd/mm/yyyy. */
  fmtDate(date: string): string { return formatDate(date); }

  cargar(): void {
    this.svc.listar().subscribe(d => this.datos.set(d));
  }

  colorEstadoPago(estado: EstadoPago): { bg: string; fg: string } {
    switch (estado) {
      case 'PAGADO':
        return { bg: '#C6F6D5', fg: '#276749' };
      case 'PENDIENTE':
        return { bg: '#FEF3C7', fg: '#b45309' };
      case 'ANULADO':
        return { bg: '#FEE2E2', fg: '#991b1b' };
      default:
        return { bg: '#E2E8F0', fg: '#4b5568' };
    }
  }

  abrirModal(v?: Venta): void {
    this.editando = !!v;
    this.sel.set(v || null);
    if (v) {
      this.form.patchValue({
        estudianteId: v.estudianteId,
        estudianteNombre: v.estudianteNombre,
        concepto: v.concepto,
        descripcion: v.descripcion,
        monto: v.monto,
        metodoPago: v.metodoPago,
        fecha: v.fecha,
        estadoPago: v.estadoPago
      });
    } else {
      this.form.reset({
        estudianteId: 0,
        estudianteNombre: '',
        concepto: 'PENSION',
        descripcion: '',
        monto: 0,
        metodoPago: 'EFECTIVO',
        fecha: todayLocalDate(),
        estadoPago: 'PAGADO'
      });
    }
    this.modalVisible.set(true);
  }

  cerrarModal(): void {
    this.modalVisible.set(false);
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    const d = this.form.value as VentaForm;
    (this.editando ? this.svc.editar(this.sel()!.id, d) : this.svc.crear(d)).subscribe({
      next: () => {
        this.notif.success(this.editando ? 'Cobro actualizado' : 'Cobro registrado');
        this.guardando.set(false);
        this.cerrarModal();
        this.cargar();
      },
      error: (e: Error) => {
        this.notif.error(e.message);
        this.guardando.set(false);
      }
    });
  }

  confirmarEliminar(v: Venta): void {
    this.sel.set(v);
    this.confirmVisible.set(true);
  }

  eliminar(): void {
    this.svc.eliminar(this.sel()!.id).subscribe({
      next: () => {
        this.notif.success('Cobro eliminado');
        this.confirmVisible.set(false);
        this.cargar();
      },
      error: (e: Error) => this.notif.error(e.message)
    });
  }

  restaurar(v: Venta): void {
    this.svc.restaurar(v.id).subscribe({
      next: () => {
        this.notif.success('Cobro restaurado');
        if (this.verEliminados()) {
          this.svc.listarEliminados().subscribe(d => this.datos.set(d));
        } else {
          this.cargar();
        }
      },
      error: (e: Error) => this.notif.error(e.message)
    });
  }

  toggleEliminados(): void {
    this.verEliminados.update(v => !v);
    if (this.verEliminados()) {
      this.svc.listarEliminados().subscribe(d => this.datos.set(d));
    } else {
      this.cargar();
    }
  }
}
