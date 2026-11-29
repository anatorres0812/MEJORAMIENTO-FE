
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import { Periodo, PeriodoForm } from '../interfaces/periodo.interface';
import { EstadoRegistro } from '../../../shared/interfaces';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

type ApiRecord = Record<string, unknown>;

function isApiRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value);
}

function readValue(record: ApiRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }
  return undefined;
}

function readString(
  record: ApiRecord,
  fallback: string,
  ...keys: string[]
): string {
  const value = readValue(record, ...keys);

  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : fallback;
}

function readNumber(
  record: ApiRecord,
  fallback: number,
  ...keys: string[]
): number {
  const value = readValue(record, ...keys);
  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
}

function readEstadoRegistro(
  record: ApiRecord,
  ...keys: string[]
): EstadoRegistro {
  const value = readValue(record, ...keys);

  if (
    value === 'ACTIVO' ||
    value === 'INACTIVO' ||
    value === 'ELIMINADO'
  ) {
    return value;
  }

  return 'INACTIVO';
}

function mapPeriodo(raw: unknown): Periodo {
  if (!isApiRecord(raw)) {
    throw new Error('Respuesta de periodo inválida.');
  }

  const estado = readEstadoRegistro(
    raw,
    'estado',
    'status',
    'recordStatus'
  );

  return {
    id: readNumber(raw, 0, 'id', 'periodoId', 'academic_period_id'),
    nombre: readString(
      raw, '', 'nombre', 'name', 'periodName', 'period_name'
    ),
    anioAcademico: readNumber(
      raw, 0, 'anioAcademico', 'academicYear', 'academic_year', 'year'
    ),
    fechaInicio: readString(
      raw, '', 'fechaInicio', 'startDate', 'start_date'
    ),
    fechaFin: readString(
      raw, '', 'fechaFin', 'endDate', 'end_date'
    ),
    activo: estado === 'ACTIVO',
    estado
  };
}

function toBackend(form: PeriodoForm) {
  return {
    name: form.nombre.trim(),
    academicYear: Number(form.anioAcademico),
    startDate: form.fechaInicio,
    endDate: form.fechaFin,
    status: form.activo ? 'ACTIVO' : 'INACTIVO'
  };
}

@Injectable({
  providedIn: 'root'
})
export class PeriodosService {

  private readonly url = `${environment.apiUrl}/periodos`;
  private readonly datos = signal<Periodo[]>([]);

  constructor(private readonly http: HttpClient) {}

  listar(estado?: string): Observable<Periodo[]> {
    const endpoint = estado === 'ACTIVO'
      ? `${this.url}/activos`
      : this.url;

    return this.http.get<unknown>(endpoint).pipe(
      map(response =>
        extractArray(response, isApiRecord).map(mapPeriodo)
      ),
      tap(periodos => this.datos.set(periodos))
    );
  }

  listarEliminados(): Observable<Periodo[]> {
    return this.http.get<unknown>(`${this.url}/eliminados`).pipe(
      map(response =>
        extractArray(response, isApiRecord).map(mapPeriodo)
      ),
      tap(periodos => this.datos.set(periodos))
    );
  }

  obtener(id: number): Observable<Periodo> {
    return this.http.get<unknown>(`${this.url}/${id}`).pipe(
      map(mapPeriodo)
    );
  }

  getActivo(): Observable<Periodo> {
    return this.http.get<unknown>(`${this.url}/activo`).pipe(
      map(mapPeriodo)
    );
  }

  crear(form: PeriodoForm): Observable<Periodo> {
    return this.http.post<unknown>(
      this.url,
      toBackend(form)
    ).pipe(
      map(mapPeriodo),
      tap(nuevo => {
        this.datos.update(lista => [...lista, nuevo]);
      })
    );
  }

  editar(id: number, form: PeriodoForm): Observable<Periodo> {
    return this.http.put<unknown>(
      `${this.url}/${id}`,
      toBackend(form)
    ).pipe(
      map(mapPeriodo),
      tap(actualizado => {
        this.datos.update(lista =>
          lista.map(periodo =>
            periodo.id === id ? actualizado : periodo
          )
        );
      })
    );
  }

  activar(id: number): Observable<Periodo> {
    return this.http.patch<unknown>(
      `${this.url}/${id}/activate`,
      {}
    ).pipe(
      map(mapPeriodo),
      tap(actualizado => {
        this.datos.update(lista =>
          lista.map(periodo => ({
            ...periodo,
            activo: periodo.id === id,
            estado: periodo.id === id ? 'ACTIVO' : 'INACTIVO'
          }))
        );
      })
    );
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete<unknown>(`${this.url}/${id}`).pipe(
      tap(() => {
        this.datos.update(lista =>
          lista.map(periodo =>
            periodo.id === id
              ? {
                  ...periodo,
                  activo: false,
                  estado: 'ELIMINADO'
                }
              : periodo
          )
        );
      })
    );
  }

  restaurar(id: number): Observable<Periodo> {
    return this.http.patch<unknown>(
      `${this.url}/${id}/restore`,
      {}
    ).pipe(
      map(mapPeriodo),
      tap(restaurado => {
        this.datos.update(lista =>
          lista.map(periodo =>
            periodo.id === id ? restaurado : periodo
          )
        );
      })
    );
  }

  getDatos() {
    return this.datos;
  }
}
