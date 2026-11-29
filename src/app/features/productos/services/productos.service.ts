import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Producto, ProductoForm } from '../interfaces/producto.interface';
import { extractArray } from '../../../core/models/api-response.model';

// ---------------------------------------------------------------------------
// Normaliza un objeto crudo del backend al modelo Producto.
// ---------------------------------------------------------------------------
function normalizar(raw: Record<string, unknown>): Producto {
  return {
    id:          Number(raw['id']),
    nombre:      String(raw['nombre']      ?? ''),
    concepto:    (raw['concepto']          ?? raw['concept'] ?? '') as Producto['concepto'],
    precioBase:  Number(raw['precioBase']  ?? raw['precio']  ?? raw['price'] ?? 0),
    descripcion: raw['descripcion'] != null ? String(raw['descripcion']) : undefined,
    estado:      (raw['estado']            ?? raw['status']  ?? 'ACTIVO') as Producto['estado'],
  };
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function normalizarRespuesta(raw: unknown): Producto {
  if (!esObjeto(raw)) throw new Error('Respuesta de producto inválida.');
  return normalizar(raw);
}

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/productos`;

  listar(): Observable<Producto[]> {
    return this.http.get<unknown>(this.api).pipe(
      map(r => extractArray(r).map(item => normalizar(item as Record<string, unknown>)))
    );
  }

  crear(form: ProductoForm): Observable<Producto> {
    return this.http.post<unknown>(this.api, form).pipe(map(normalizarRespuesta));
  }

  editar(id: number, form: ProductoForm): Observable<Producto> {
    return this.http.put<unknown>(`${this.api}/${id}`, form).pipe(map(normalizarRespuesta));
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/${id}`);
  }
}
