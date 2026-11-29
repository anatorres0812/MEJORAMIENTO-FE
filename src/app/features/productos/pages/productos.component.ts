import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ProductosService } from '../services/productos.service';
import { Producto, ProductoForm } from '../interfaces/producto.interface';
import { ConceptoVenta } from '../../ventas/interfaces/venta.interface';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { formatCurrency } from '../../../shared/utils/helpers';

@Component({
  selector: 'app-productos',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, ConfirmDialogComponent],
  template: `
<div class="page-container">
  <div class="page-header">
    <div>
      <h2>🛒 Catálogo de Productos</h2>
      <p>Conceptos de cobro disponibles para aplicar a matrículas y ventas</p>
    </div>
    <button class="btn btn-primary" (click)="abrirModal()">+ Nuevo Producto</button>
  </div>

  <div class="card">
    @if (cargando()) {
      <div class="loading-wrap"><div class="spinner-md"></div> Cargando productos...</div>
    } @else if (datos().length === 0) {
      <div class="empty-state">
        <div class="empty-icon">🛒</div>
        <p>No hay productos en el catálogo</p>
        <button class="btn btn-primary" (click)="abrirModal()">+ Agregar producto</button>
      </div>
    } @else {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Nombre</th><th>Concepto</th><th>Precio Base</th>
              <th>Descripción</th><th>Estado</th><th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (p of datos(); track p.id) {
              <tr>
                <td><strong>{{ p.nombre }}</strong></td>
                <td><span class="badge badge-inactivo">{{ p.concepto }}</span></td>
                <td><strong>{{ fmt(p.precioBase) }}</strong></td>
                <td class="text-sm text-muted">{{ p.descripcion || '—' }}</td>
                <td><span class="badge badge-{{ p.estado.toLowerCase() }}">{{ p.estado }}</span></td>
                <td>
                  <div class="acciones">
                    @if (p.estado !== 'ELIMINADO') {
                      <button class="btn btn-outline btn-sm btn-icon" title="Editar" (click)="abrirModal(p)">✏️</button>
                      <button class="btn btn-danger btn-sm btn-icon" title="Eliminar" (click)="confirmarEliminar(p)">🗑️</button>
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
    <div class="modal" style="max-width:480px">
      <div class="modal-header">
        <h3>{{ editando ? '✏️ Editar Producto' : '+ Nuevo Producto' }}</h3>
        <button class="btn-close-modal" (click)="cerrarModal()">×</button>
      </div>
      <form [formGroup]="form" (ngSubmit)="guardar()">
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group" style="grid-column:1/-1">
              <label for="prod-nombre">Nombre *</label>
              <input id="prod-nombre" class="form-control" formControlName="nombre" placeholder="Ej: Pensión Enero" />
              @if (form.get('nombre')?.invalid && form.get('nombre')?.touched) {
                <span class="form-error">Requerido</span>
              }
            </div>
            <div class="form-group">
              <label for="prod-concepto">Concepto *</label>
              <select id="prod-concepto" class="form-control" formControlName="concepto">
                <option value="PENSION">Pensión</option>
                <option value="MATRICULA">Matrícula</option>
                <option value="UNIFORME">Uniforme</option>
                <option value="UTILES">Útiles</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div class="form-group">
              <label for="prod-precio">Precio Base (S/) *</label>
              <input id="prod-precio" class="form-control" type="number" step="0.01" min="0.01" formControlName="precioBase" placeholder="0.00" />
              @if (form.get('precioBase')?.invalid && form.get('precioBase')?.touched) {
                <span class="form-error">Ingrese un precio mayor a 0</span>
              }
            </div>
            <div class="form-group" style="grid-column:1/-1">
              <label for="prod-descripcion">Descripción</label>
              <textarea id="prod-descripcion" class="form-control" formControlName="descripcion" rows="2" placeholder="Descripción opcional"></textarea>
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

<app-confirm-dialog [visible]="confirmVisible()" titulo="Eliminar Producto"
  [mensaje]="'¿Eliminar el producto ' + (sel()?.nombre || '') + '?'"
  tipo="danger" (confirmado)="eliminar()" (cancelado)="confirmVisible.set(false)" />
  `
})
export class ProductosComponent implements OnInit {
  private svc = inject(ProductosService);
  private notif = inject(NotificationService);
  private fb = inject(FormBuilder);

  cargando = signal(false);
  guardando = signal(false);
  modalVisible = signal(false);
  confirmVisible = signal(false);
  editando = false;
  sel = signal<Producto | null>(null);
  datos = signal<Producto[]>([]);

  form = this.fb.group({
    nombre:      ['', Validators.required],
    concepto:    ['PENSION' as ConceptoVenta, Validators.required],
    precioBase:  [0, [Validators.required, Validators.min(0.01)]],
    descripcion: ['']
  });

  fmt = formatCurrency;

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.cargando.set(true);
    this.svc.listar().subscribe({
      next: d => { this.datos.set(d); this.cargando.set(false); },
      error: () => this.cargando.set(false)
    });
  }

  abrirModal(p?: Producto): void {
    this.editando = !!p;
    this.sel.set(p ?? null);
    this.form.reset({
      nombre:      p?.nombre      ?? '',
      concepto:    p?.concepto    ?? 'PENSION',
      precioBase:  p?.precioBase  ?? 0,
      descripcion: p?.descripcion ?? ''
    });
    this.modalVisible.set(true);
  }

  cerrarModal(): void { this.modalVisible.set(false); }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.guardando.set(true);
    const body = this.form.value as ProductoForm;
    const op = this.editando
      ? this.svc.editar(this.sel()!.id, body)
      : this.svc.crear(body);
    op.subscribe({
      next: () => {
        this.notif.success(this.editando ? 'Producto actualizado' : 'Producto creado');
        this.guardando.set(false);
        this.cerrarModal();
        this.cargar();
      },
      error: (e: Error) => { this.notif.error(e.message); this.guardando.set(false); }
    });
  }

  confirmarEliminar(p: Producto): void { this.sel.set(p); this.confirmVisible.set(true); }

  eliminar(): void {
    this.svc.eliminar(this.sel()!.id).subscribe({
      next: () => {
        this.notif.success('Producto eliminado');
        this.confirmVisible.set(false);
        this.cargar();
      },
      error: (e: Error) => this.notif.error(e.message)
    });
  }
}
