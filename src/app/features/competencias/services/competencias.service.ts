
import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import {
  Competencia,
  CompetenciaForm
} from '../interfaces/competencia.interface';

import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

import {
  NivelEducativo,
  EstadoRegistro
} from '../../../shared/interfaces';

interface CompetenciaApi {
  id: number;

  codigo?: string;
  code?: string;

  nombre?: string;
  name?: string;

  descripcion?: string;
  description?: string;

  cursoId?: number;
  courseId?: number;

  cursoNombre?: string;
  courseName?: string;

  nivel?: NivelEducativo;
  level?: NivelEducativo;

  gradoIds?: number[];
  gradeIds?: number[];

  gradoNombres?: string[];
  gradeNames?: string[];

  estado?: EstadoRegistro;
  status?: EstadoRegistro;
}

/**
 * Convierte la respuesta del backend al modelo utilizado
 * por Angular.
 */
function mapCompetencia(raw: CompetenciaApi): Competencia {
  return {
    id: raw.id,

    codigo: raw.codigo ?? raw.code ?? '',

    nombre: raw.nombre ?? raw.name ?? '',

    descripcion:
      raw.descripcion ??
      raw.description ??
      undefined,

    cursoId:
      raw.cursoId ??
      raw.courseId ??
      0,

    cursoNombre:
      raw.cursoNombre ??
      raw.courseName ??
      undefined,

    nivel:
      raw.nivel ??
      raw.level ??
      'PRIMARIA',

    gradoIds:
      raw.gradoIds ??
      raw.gradeIds ??
      [],

    gradoNombres:
      raw.gradoNombres ??
      raw.gradeNames ??
      [],

    estado:
      raw.estado ??
      raw.status ??
      'ACTIVO'
  };
}

@Injectable({
  providedIn: 'root'
})
export class CompetenciasService {

  private readonly url =
    `${environment.apiUrl}/competencias`;

  private readonly datos = signal<Competencia[]>([]);

  constructor(
    private readonly http: HttpClient
  ) {}

  // ==========================================
  // LISTAR COMPETENCIAS
  // ==========================================

  listar(filtros?: {
    cursoId?: number;
    nivel?: string;
  }): Observable<Competencia[]> {

    let params = new HttpParams();

    if (filtros?.cursoId) {
      params = params.set(
        'cursoId',
        String(filtros.cursoId)
      );
    }

    if (filtros?.nivel) {
      params = params.set(
        'nivel',
        filtros.nivel
      );
    }

    return this.http
      .get<unknown>(this.url, { params })
      .pipe(
        map(response =>
          extractArray<CompetenciaApi>(response)
            .map(item => mapCompetencia(item))
        ),

        tap(competencias => {
          this.datos.set(competencias);
        })
      );
  }

  // ==========================================
  // LISTAR COMPETENCIAS ELIMINADAS
  // ==========================================

  listarEliminados(): Observable<Competencia[]> {

    return this.http
      .get<unknown>(`${this.url}/eliminados`)
      .pipe(
        map(response =>
          extractArray<CompetenciaApi>(response)
            .map(item => mapCompetencia(item))
        ),

        tap(competencias => {
          this.datos.set(competencias);
        })
      );
  }

  // ==========================================
  // OBTENER COMPETENCIA POR ID
  // ==========================================

  obtener(id: number): Observable<Competencia> {

    return this.http
      .get<CompetenciaApi>(`${this.url}/${id}`)
      .pipe(
        map(response => mapCompetencia(response))
      );
  }

  // ==========================================
  // CREAR COMPETENCIA
  // ==========================================

  crear(form: CompetenciaForm): Observable<Competencia> {

    return this.http
      .post<CompetenciaApi>(this.url, form)
      .pipe(
        map(response => mapCompetencia(response)),

        tap(nueva => {
          this.datos.update(lista => [
            ...lista.filter(item => item.id !== nueva.id),
            nueva
          ]);
        })
      );
  }

  // ==========================================
  // EDITAR COMPETENCIA
  // ==========================================

  editar(
    id: number,
    form: CompetenciaForm
  ): Observable<Competencia> {

    return this.http
      .put<CompetenciaApi>(
        `${this.url}/${id}`,
        form
      )
      .pipe(
        map(response => mapCompetencia(response)),

        tap(actualizada => {
          this.datos.update(lista =>
            lista.map(item =>
              item.id === id
                ? actualizada
                : item
            )
          );
        })
      );
  }

  // ==========================================
  // ELIMINAR COMPETENCIA
  // ==========================================

  eliminar(id: number): Observable<unknown> {

    return this.http
      .delete<CompetenciaApi>(`${this.url}/${id}`)
      .pipe(
        tap(response => {

          const eliminada = response
            ? mapCompetencia(response)
            : null;

          this.datos.update(lista =>
            lista.map(item =>
              item.id === id
                ? eliminada ?? {
                    ...item,
                    estado: 'ELIMINADO' as EstadoRegistro
                  }
                : item
            )
          );
        })
      );
  }

  // ==========================================
  // RESTAURAR COMPETENCIA
  // ==========================================

  restaurar(id: number): Observable<Competencia> {

    return this.http
      .patch<CompetenciaApi>(
        `${this.url}/${id}/restore`,
        {}
      )
      .pipe(
        map(response => mapCompetencia(response)),

        tap(restaurada => {
          this.datos.update(lista =>
            lista.map(item =>
              item.id === id
                ? restaurada
                : item
            )
          );
        })
      );
  }

  // ==========================================
  // OBTENER DATOS REACTIVOS
  // ==========================================

  getDatos() {
    return this.datos;
  }
}
