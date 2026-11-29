import { EstadoRegistro } from '../../../shared/interfaces';
import { ConceptoVenta } from '../../ventas/interfaces/venta.interface';

/** A catalog item that can be charged to a student. */
export interface Producto {
  id: number;
  nombre: string;
  concepto: ConceptoVenta;
  precioBase: number;
  descripcion?: string;
  estado: EstadoRegistro;
}

export interface ProductoForm {
  nombre: string;
  concepto: ConceptoVenta;
  precioBase: number;
  descripcion?: string;
}

// Backend contract (pending implementation):
// GET    /api/productos           - List active products
// GET    /api/productos/{id}      - Get by id
// POST   /api/productos           - Create
// PUT    /api/productos/{id}      - Update
// DELETE /api/productos/{id}      - Soft delete
