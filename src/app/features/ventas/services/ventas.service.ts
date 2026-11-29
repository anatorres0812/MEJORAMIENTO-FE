import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { Venta, VentaForm } from '../interfaces/venta.interface';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

@Injectable({ providedIn: 'root' })
export class VentasService {
  private readonly url = `${environment.apiUrl}/ventas`;
  private datos = signal<Venta[]>([]);

  constructor(private http: HttpClient) {}

  listar(estado?: string): Observable<Venta[]> {
    const endpoint = estado === 'ACTIVO' ? `${this.url}/activos` : this.url;
    return this.http.get<unknown>(endpoint).pipe(
      map(r => extractArray<Venta>(r)),
      tap(d => this.datos.set(d))
    );
  }

  listarEliminados(): Observable<Venta[]> {
    return this.http.get<unknown>(`${this.url}/eliminados`).pipe(
      map(r => extractArray<Venta>(r)),
      tap(d => this.datos.set(d))
    );
  }

  obtener(id: number): Observable<Venta> {
    return this.http.get<Venta>(`${this.url}/${id}`);
  }

  crear(form: VentaForm): Observable<Venta> {
    return this.http.post<Venta>(this.url, form).pipe(
      tap(nuevo => this.datos.update(list => [...list, nuevo]))
    );
  }

  editar(id: number, form: VentaForm): Observable<Venta> {
    return this.http.put<Venta>(`${this.url}/${id}`, form).pipe(
      tap(act => this.datos.update(list => list.map(v => (v.id === id ? act : v))))
    );
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete<unknown>(`${this.url}/${id}`).pipe(
      tap(() =>
        this.datos.update(list =>
          list.map(v =>
            v.id === id ? { ...v, estado: 'ELIMINADO' as const } : v
          )
        )
      )
    );
  }

  restaurar(id: number): Observable<Venta> {
    return this.http.patch<Venta>(`${this.url}/${id}/restaurar`, {}).pipe(
      tap(act => this.datos.update(list => list.map(v => (v.id === id ? act : v))))
    );
  }

  getDatos() {
    return this.datos;
  }
}
