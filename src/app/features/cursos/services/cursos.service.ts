
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import { Curso, CursoForm } from '../interfaces/curso.interface';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';
import { NivelEducativo, EstadoRegistro } from '../../../shared/interfaces';

interface CursoApi {
  id: number;

  codigo?: string;
  code?: string;

  nombre?: string;
  name?: string;

  descripcion?: string;
  description?: string;

  nivel?: NivelEducativo;
  level?: NivelEducativo;

  horasSemanales?: number;
  weeklyHours?: number;

  profesorId?: number | null;
  teacherId?: number | null;

  profesorNombre?: string;
  teacherName?: string;

  gradoIds?: number[];
  gradeIds?: number[];

  gradoNombres?: string[];
  gradeNames?: string[];

  estado?: EstadoRegistro;
  status?: EstadoRegistro;
}

function mapCurso(raw: CursoApi): Curso {
  return {
    id: raw.id,
    codigo: raw.codigo ?? raw.code ?? '',
    nombre: raw.nombre ?? raw.name ?? '',
    descripcion: raw.descripcion ?? raw.description ?? undefined,
    nivel: raw.nivel ?? raw.level ?? 'PRIMARIA',
    horasSemanales: raw.horasSemanales ?? raw.weeklyHours ?? undefined,
    profesorId: raw.profesorId ?? raw.teacherId ?? null,
    profesorNombre: raw.profesorNombre ?? raw.teacherName ?? undefined,
    gradoIds: raw.gradoIds ?? raw.gradeIds ?? [],
    gradoNombres: raw.gradoNombres ?? raw.gradeNames ?? [],
    estado: raw.estado ?? raw.status ?? 'ACTIVO'
  };
}

@Injectable({
  providedIn: 'root'
})
export class CursosService {

  private readonly url = `${environment.apiUrl}/cursos`;

  private datos = signal<Curso[]>([]);

  constructor(private http: HttpClient) {}

  listar(filtros?: {
    nivel?: string;
    estado?: string;
  }): Observable<Curso[]> {

    return this.http.get<unknown>(this.url).pipe(
      map(respuesta =>
        extractArray<CursoApi>(respuesta).map(mapCurso)
      ),
      map(cursos => {
        let resultado = cursos;

        if (filtros?.nivel) {
          resultado = resultado.filter(
            curso => curso.nivel === filtros.nivel
          );
        }

        if (filtros?.estado) {
          resultado = resultado.filter(
            curso => curso.estado === filtros.estado
          );
        }

        return resultado;
      }),
      tap(cursos => this.datos.set(cursos))
    );
  }

  listarEliminados(): Observable<Curso[]> {
    return this.http.get<unknown>(
      `${this.url}/eliminados`
    ).pipe(
      map(respuesta =>
        extractArray<CursoApi>(respuesta).map(mapCurso)
      ),
      tap(cursos => this.datos.set(cursos))
    );
  }

  obtener(id: number): Observable<Curso> {
    return this.http.get<CursoApi>(
      `${this.url}/${id}`
    ).pipe(
      map(mapCurso)
    );
  }

  crear(form: CursoForm): Observable<Curso> {
    return this.http.post<CursoApi>(
      this.url,
      form
    ).pipe(
      map(mapCurso),
      tap(nuevo =>
        this.datos.update(lista => [...lista, nuevo])
      )
    );
  }

  editar(id: number, form: CursoForm): Observable<Curso> {
    return this.http.put<CursoApi>(
      `${this.url}/${id}`,
      form
    ).pipe(
      map(mapCurso),
      tap(actualizado =>
        this.datos.update(lista =>
          lista.map(curso =>
            curso.id === id ? actualizado : curso
          )
        )
      )
    );
  }

  eliminar(id: number): Observable<Curso> {
    return this.http.delete<CursoApi>(
      `${this.url}/${id}`
    ).pipe(
      map(mapCurso),
      tap(eliminado =>
        this.datos.update(lista =>
          lista.map(curso =>
            curso.id === id ? eliminado : curso
          )
        )
      )
    );
  }

  restaurar(id: number): Observable<Curso> {
    return this.http.patch<CursoApi>(
      `${this.url}/${id}/restore`,
      {}
    ).pipe(
      map(mapCurso),
      tap(actualizado =>
        this.datos.update(lista =>
          lista.map(curso =>
            curso.id === id ? actualizado : curso
          )
        )
      )
    );
  }

  getDatos() {
    return this.datos;
  }
}
