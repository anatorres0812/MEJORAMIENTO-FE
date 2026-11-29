
import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import { Profesor, ProfesorForm } from '../interfaces/profesor.interface';
import {
  EstadoRegistro,
  NivelEducativo,
  TipoDocumento
} from '../../../shared/interfaces';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

function normalizar(raw: Record<string, unknown>): Profesor {
  const str = (...keys: string[]): string => {
    for (const key of keys) {
      const value = raw[key];
      if (value !== undefined && value !== null && value !== '') {
        return String(value);
      }
    }
    return '';
  };

  const id = Number(str('id', 'profesorId', 'teacherId'));

  const estadoRaw = str('estado', 'status', 'activo').toLowerCase();

  const estados: Record<string, EstadoRegistro> = {
    activo: 'ACTIVO',
    active: 'ACTIVO',
    true: 'ACTIVO',
    inactivo: 'INACTIVO',
    inactive: 'INACTIVO',
    false: 'INACTIVO',
    eliminado: 'ELIMINADO',
    deleted: 'ELIMINADO'
  };

  const estado = estados[estadoRaw] ?? 'ACTIVO';

  const nivelRaw = str(
    'nivel',
    'nivelEducativo',
    'nivel_educativo',
    'level'
  ).toUpperCase();

  const nivel = ['INICIAL', 'PRIMARIA', 'SECUNDARIA'].includes(nivelRaw)
    ? nivelRaw as NivelEducativo
    : undefined;

  return {
    id,
    tipoDocumento: str(
      'tipoDocumento',
      'tipo_documento',
      'tipoDoc',
      'documentType'
    ) as TipoDocumento || 'DNI',

    numeroDocumento: str(
      'numeroDocumento',
      'numero_documento',
      'dni',
      'documento',
      'nroDocumento',
      'documentNumber'
    ),

    nombres: str('nombres', 'nombre', 'firstName', 'first_name'),
    apellidos: str('apellidos', 'apellido', 'lastName', 'last_name'),

    especialidad: str(
      'especialidad',
      'specialization',
      'especialization',
      'area',
      'specialty'
    ),

    nivel,
    telefono: str('telefono', 'celular', 'phone', 'tel'),
    correo: str('correo', 'email', 'correoElectronico', 'mail'),

    fechaContratacion: str(
      'fechaContratacion',
      'fecha_contratacion',
      'fechaIngreso',
      'hireDate'
    ),

    estado
  };
}

@Injectable({
  providedIn: 'root'
})
export class ProfesoresService {

  private readonly url = `${environment.apiUrl}/profesores`;

  private datos = signal<Profesor[]>([]);

  constructor(private readonly http: HttpClient) {}

  private mapear(raw: unknown[]): Profesor[] {
    return raw
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' &&
          item !== null &&
          !Array.isArray(item)
      )
      .map(item => normalizar(item))
      .filter(profesor => Number.isFinite(profesor.id) && profesor.id > 0);
  }

  /**
   * Obtiene todos los profesores registrados.
   * Incluye activos e inactivos, excluye eliminados.
   */
  listarTodos(): Observable<Profesor[]> {
    return this.http.get<unknown>(this.url).pipe(
      map(response => this.mapear(extractArray(response))),
      map(profesores =>
        profesores.filter(
          profesor => profesor.estado !== 'ELIMINADO'
        )
      ),
      tap(profesores => this.datos.set(profesores))
    );
  }

  listar(filtros?: {
    busqueda?: string;
    estado?: string;
    especialidad?: string;
  }): Observable<Profesor[]> {

    let params = new HttpParams();

    if (filtros?.busqueda) {
      params = params.set('busqueda', filtros.busqueda);
    }

    if (filtros?.especialidad) {
      params = params.set('especialidad', filtros.especialidad);
    }

    const endpoint = filtros?.estado === 'ACTIVO'
      ? `${this.url}/activos`
      : filtros?.estado === 'INACTIVO'
        ? `${this.url}/inactivos`
        : this.url;

    return this.http.get<unknown>(endpoint, { params }).pipe(
      map(response => this.mapear(extractArray(response))),
      tap(profesores => this.datos.set(profesores))
    );
  }

  listarEliminados(): Observable<Profesor[]> {
    return this.http.get<unknown>(`${this.url}/eliminados`).pipe(
      map(response => this.mapear(extractArray(response))),
      tap(profesores => this.datos.set(profesores))
    );
  }

  obtener(id: number): Observable<Profesor> {
    return this.http.get<unknown>(`${this.url}/${id}`).pipe(
      map(response =>
        normalizar(response as Record<string, unknown>)
      )
    );
  }

  crear(form: ProfesorForm): Observable<Profesor> {
    return this.http.post<unknown>(this.url, form).pipe(
      map(response =>
        normalizar(response as Record<string, unknown>)
      ),
      tap(nuevo =>
        this.datos.update(lista => [...lista, nuevo])
      )
    );
  }

  editar(id: number, form: ProfesorForm): Observable<Profesor> {
    return this.http.put<unknown>(`${this.url}/${id}`, form).pipe(
      map(response =>
        normalizar(response as Record<string, unknown>)
      ),
      tap(actualizado =>
        this.datos.update(lista =>
          lista.map(profesor =>
            profesor.id === id ? actualizado : profesor
          )
        )
      )
    );
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete<unknown>(`${this.url}/${id}`).pipe(
      tap(() =>
        this.datos.update(lista =>
          lista.map(profesor =>
            profesor.id === id
              ? { ...profesor, estado: 'ELIMINADO' as const }
              : profesor
          )
        )
      )
    );
  }

  restaurar(id: number): Observable<Profesor> {
    return this.http.patch<unknown>(
      `${this.url}/${id}/restaurar`,
      {}
    ).pipe(
      map(response =>
        normalizar(response as Record<string, unknown>)
      ),
      tap(actualizado =>
        this.datos.update(lista =>
          lista.map(profesor =>
            profesor.id === id ? actualizado : profesor
          )
        )
      )
    );
  }

  getDatos() {
    return this.datos;
  }
}
