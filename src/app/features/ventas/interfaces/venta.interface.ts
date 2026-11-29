import { EstadoRegistro } from '../../../shared/interfaces';

// Conceptos comerciales gestionados por el colegio.
export type ConceptoVenta =
  | 'PENSION'
  | 'MATRICULA'
  | 'UNIFORME'
  | 'UTILES'
  | 'OTRO';

// Medios de pago aceptados en caja.
export type MetodoPago =
  | 'EFECTIVO'
  | 'TARJETA'
  | 'TRANSFERENCIA'
  | 'YAPE'
  | 'PLIN';

// Estado del cobro (independiente del estado lógico del registro).
export type EstadoPago = 'PAGADO' | 'PENDIENTE' | 'ANULADO';

export interface Venta {
  id: number;
  codigo: string;
  estudianteId: number;
  estudianteNombre: string;
  concepto: ConceptoVenta;
  descripcion: string;
  monto: number;
  metodoPago: MetodoPago;
  fecha: string; // YYYY-MM-DD
  estadoPago: EstadoPago;
  estado: EstadoRegistro;
}

// Contrato para crear/editar. El código y el estado lógico los resuelve el backend.
export interface VentaForm {
  estudianteId: number;
  estudianteNombre: string;
  concepto: ConceptoVenta;
  descripcion?: string;
  monto: number;
  metodoPago: MetodoPago;
  fecha: string;
  estadoPago: EstadoPago;
}

// Contrato backend:
// GET    /api/ventas              - Listar (opcional ?estado=ACTIVO)
// GET    /api/ventas/eliminados   - Listar eliminados lógicamente
// GET    /api/ventas/{id}         - Obtener por ID
// POST   /api/ventas              - Crear
// PUT    /api/ventas/{id}         - Actualizar
// DELETE /api/ventas/{id}         - Eliminación lógica
// PATCH  /api/ventas/{id}/restaurar - Restaurar
