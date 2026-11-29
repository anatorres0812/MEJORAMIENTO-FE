
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import {
  Observable,
  map,
  of,
  from,
  concatMap,
  toArray,
  switchMap,
  catchError
} from 'rxjs';

import { environment } from '../../../environments/environment';

import {
  Grado,
  Seccion,
  NivelEducativo
} from '../interfaces/grado.interface';

type Turno = 'MANANA' | 'TARDE' | 'NOCHE';

interface GradoRequest {
  name: string;
  level: NivelEducativo;
  sortOrder: number;
  description: string | null;
  status: string;
}

interface SeccionRequest {
  name: string;
  gradoId: number;
  capacity: number;
  shift: Turno;
  status: string;
}

@Injectable({
  providedIn: 'root'
})
export class GradosService {

  private readonly gradosUrl = `${environment.apiUrl}/grados`;
  private readonly seccionesUrl = `${environment.apiUrl}/secciones`;

  constructor(private readonly http: HttpClient) {}

  // =====================================================
  // MÉTODOS GENERALES
  // =====================================================

  private extraerArray<T>(respuesta: unknown): T[] {
    if (Array.isArray(respuesta)) {
      return respuesta as T[];
    }

    if (!respuesta || typeof respuesta !== 'object') {
      return [];
    }

    const data = respuesta as Record<string, unknown>;

    if (Array.isArray(data['data'])) return data['data'] as T[];
    if (Array.isArray(data['content'])) return data['content'] as T[];
    if (Array.isArray(data['result'])) return data['result'] as T[];
    if (Array.isArray(data['items'])) return data['items'] as T[];

    return [];
  }

  private normalizarTexto(valor: unknown): string {
    return String(valor ?? '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
  }

  private normalizarNivel(valor: unknown): NivelEducativo | null {
    const nivel = this.normalizarTexto(valor);

    if (nivel.includes('INICIAL')) return 'INICIAL';
    if (nivel.includes('PRIMARIA')) return 'PRIMARIA';
    if (nivel.includes('SECUNDARIA')) return 'SECUNDARIA';

    return null;
  }

  private normalizarEstado(valor: unknown): string {
    const estado = this.normalizarTexto(valor || 'ACTIVO');

    if (estado === 'ACTIVE' || estado === 'ACTIVO') {
      return 'ACTIVO';
    }

    if (estado === 'DELETED' || estado === 'ELIMINADO') {
      return 'ELIMINADO';
    }

    if (estado === 'INACTIVE' || estado === 'INACTIVO') {
      return 'INACTIVO';
    }

    return estado;
  }

  private normalizarTurno(valor: unknown): Turno {
    const turno = this.normalizarTexto(valor);

    if (turno === 'TARDE') return 'TARDE';
    if (turno === 'NOCHE') return 'NOCHE';

    return 'MANANA';
  }

  private obtenerOrden(nombre: string, ordenBackend: unknown): number {
    const orden = Number(ordenBackend);

    if (Number.isInteger(orden) && orden > 0) {
      return orden;
    }

    const coincidencia = nombre.match(/\d+/);

    return coincidencia ? Number(coincidencia[0]) : 0;
  }

  // =====================================================
  // CONVERSIÓN DE GRADOS PARA SPRING BOOT
  // =====================================================

  private convertirGradoRequest(data: Partial<Grado>): GradoRequest {
    return {
      name: data.nombre?.trim() ?? '',
      level: data.nivel ?? 'PRIMARIA',
      sortOrder: Number(data.orden ?? 1),
      description: data.descripcion?.trim() || null,
      status: data.estado === 'ELIMINADO' ? 'ELIMINADO' : 'ACTIVO'
    };
  }

  // =====================================================
  // CONVERSIÓN DE SECCIONES PARA SPRING BOOT
  // =====================================================

  private convertirSeccionRequest(
    data: Partial<Seccion>
  ): SeccionRequest {
    return {
      name: data.nombre?.trim() ?? '',
      gradoId: Number(data.gradoId ?? 0),
      capacity: Number(data.capacidad ?? 30),
      shift: this.normalizarTurno(data.turno),
      status: data.estado === 'ELIMINADO' ? 'ELIMINADO' : 'ACTIVO'
    };
  }

  // =====================================================
  // NORMALIZAR GRADOS
  // =====================================================

  private mapGrado(item: any): Grado | null {
    const id = Number(
      item?.id ??
      item?.gradoId ??
      item?.gradeId ??
      item?.grade_id ??
      item?.grado_id
    );

    const nombre = String(
      item?.name ??
      item?.nombre ??
      item?.gradeName ??
      item?.grade_name ??
      item?.grado_nombre ??
      ''
    ).trim();

    const nivel = this.normalizarNivel(
      item?.level ??
      item?.nivel ??
      item?.educationLevel ??
      item?.education_level ??
      item?.nivelEducativo
    );

    const orden = this.obtenerOrden(
      nombre,
      item?.sortOrder ??
      item?.orden ??
      item?.gradeOrder ??
      item?.grade_order
    );

    if (!Number.isInteger(id) || id <= 0 || !nombre || !nivel) {
      return null;
    }

    return {
      id,
      nombre,
      nivel,
      orden,
      descripcion: item?.description ?? item?.descripcion ?? '',
      estado: this.normalizarEstado(
        item?.status ?? item?.estado
      )
    };
  }

  // =====================================================
  // NORMALIZAR SECCIONES
  // =====================================================

  private mapSeccion(item: any): Seccion | null {
    const grado = item?.grade ?? item?.grado ?? {};

    const id = Number(
      item?.id ??
      item?.sectionId ??
      item?.section_id ??
      item?.seccionId
    );

    const nombre = String(
      item?.name ??
      item?.nombre ??
      item?.sectionName ??
      item?.section_name ??
      ''
    ).trim();

    const gradoId = Number(
      item?.gradeId ??
      item?.gradoId ??
      item?.grade_id ??
      item?.grado_id ??
      grado?.id
    );

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !nombre ||
      !Number.isInteger(gradoId) ||
      gradoId <= 0
    ) {
      return null;
    }

    return {
      id,
      nombre,
      gradoId,
      gradoNombre: String(
        item?.gradeName ??
        item?.gradoNombre ??
        grado?.name ??
        grado?.nombre ??
        ''
      ),
      nivel: this.normalizarNivel(
        item?.level ??
        item?.nivel ??
        item?.educationLevel ??
        grado?.level
      ) ?? undefined,
      capacidad: Number(
        item?.capacity ??
        item?.capacidad ??
        0
      ),
      turno: this.normalizarTurno(
        item?.shift ?? item?.turno
      ),
      estado: this.normalizarEstado(
        item?.status ?? item?.estado
      )
    };
  }

  // =====================================================
  // LISTAR GRADOS
  // =====================================================

  listarGrados(nivel?: NivelEducativo): Observable<Grado[]> {
    const url = nivel
      ? `${this.gradosUrl}/nivel/${encodeURIComponent(nivel)}`
      : `${this.gradosUrl}/activos`;

    return this.http.get<unknown>(url).pipe(
      map(respuesta =>
        this.extraerArray<any>(respuesta)
          .map(item => this.mapGrado(item))
          .filter((grado): grado is Grado => grado !== null)
          .filter(grado =>
            grado.estado === 'ACTIVO' &&
            (!nivel || grado.nivel === nivel)
          )
          .sort((a, b) => a.orden - b.orden)
      )
    );
  }

  listarGradosEliminados(): Observable<Grado[]> {
    return this.http.get<unknown>(
      `${this.gradosUrl}/eliminados`
    ).pipe(
      map(respuesta =>
        this.extraerArray<any>(respuesta)
          .map(item => this.mapGrado(item))
          .filter((grado): grado is Grado => grado !== null)
          .filter(grado => grado.estado === 'ELIMINADO')
          .sort((a, b) => a.orden - b.orden)
      )
    );
  }

  // =====================================================
  // CRUD DE GRADOS
  // =====================================================

  crearGrado(data: Partial<Grado>): Observable<unknown> {
    return this.http.post<unknown>(
      this.gradosUrl,
      this.convertirGradoRequest(data)
    );
  }

  editarGrado(
    id: number,
    data: Partial<Grado>
  ): Observable<unknown> {
    return this.http.put<unknown>(
      `${this.gradosUrl}/${id}`,
      this.convertirGradoRequest(data)
    );
  }

  eliminarGrado(id: number): Observable<unknown> {
    return this.http.delete<unknown>(
      `${this.gradosUrl}/${id}`
    );
  }

  restaurarGrado(id: number): Observable<unknown> {
    return this.http.patch<unknown>(
      `${this.gradosUrl}/${id}/restaurar`,
      {}
    );
  }

  // =====================================================
  // LISTAR SECCIONES
  // =====================================================

  listarSecciones(gradoId?: number): Observable<Seccion[]> {
    const url = gradoId
      ? `${this.seccionesUrl}/grado/${gradoId}`
      : `${this.seccionesUrl}/activos`;

    return this.http.get<unknown>(url).pipe(
      catchError(error => {
        console.error('Error al cargar secciones:', error);

        return this.http.get<unknown>(
          this.seccionesUrl
        );
      }),
      map(respuesta =>
        this.extraerArray<any>(respuesta)
          .map(item => this.mapSeccion(item))
          .filter((seccion): seccion is Seccion => seccion !== null)
          .filter(seccion =>
            seccion.estado === 'ACTIVO' &&
            (!gradoId || seccion.gradoId === Number(gradoId))
          )
          .sort((a, b) =>
            a.nombre.localeCompare(b.nombre, 'es')
          )
      )
    );
  }

  listarSeccionesEliminadas(): Observable<Seccion[]> {
    return this.http.get<unknown>(
      `${this.seccionesUrl}/eliminados`
    ).pipe(
      map(respuesta =>
        this.extraerArray<any>(respuesta)
          .map(item => this.mapSeccion(item))
          .filter((seccion): seccion is Seccion => seccion !== null)
          .filter(seccion => seccion.estado === 'ELIMINADO')
          .sort((a, b) =>
            a.nombre.localeCompare(b.nombre, 'es')
          )
      )
    );
  }

  // =====================================================
  // CRUD DE SECCIONES
  // =====================================================

  crearSeccion(data: Partial<Seccion>): Observable<unknown> {
    return this.http.post<unknown>(
      this.seccionesUrl,
      this.convertirSeccionRequest(data)
    );
  }

  editarSeccion(
    id: number,
    data: Partial<Seccion>
  ): Observable<unknown> {
    return this.http.put<unknown>(
      `${this.seccionesUrl}/${id}`,
      this.convertirSeccionRequest(data)
    );
  }

  eliminarSeccion(id: number): Observable<unknown> {
    return this.http.delete<unknown>(
      `${this.seccionesUrl}/${id}`
    );
  }

  restaurarSeccion(id: number): Observable<unknown> {
    return this.http.patch<unknown>(
      `${this.seccionesUrl}/${id}/restore`,
      {}
    );
  }

  // =====================================================
  // NORMALIZAR NOMBRE DE SECCIÓN
  // =====================================================

  private normalizarNombreSeccion(nombre: unknown): string {
    return this.normalizarTexto(nombre)
      .replace(/^SECCION[\s_-]*/, '')
      .replace(/^SECTION[\s_-]*/, '')
      .trim();
  }

  // =====================================================
  // ASEGURAR SECCIONES A Y B
  // =====================================================

  asegurarSeccionesAB(gradoId: number): Observable<Seccion[]> {
    if (!Number.isInteger(gradoId) || gradoId <= 0) {
      throw new Error('El identificador del grado no es válido.');
    }

    return this.listarSecciones(gradoId).pipe(
      switchMap(seccionesIniciales => {

        const letrasExistentes = new Set(
          seccionesIniciales.map(seccion =>
            this.normalizarNombreSeccion(seccion.nombre)
          )
        );

        const faltantes = (['A', 'B'] as const).filter(
          letra => !letrasExistentes.has(letra)
        );

        if (faltantes.length === 0) {
          return of(seccionesIniciales);
        }

        return from(faltantes).pipe(
          concatMap(letra => {
            const datos: SeccionRequest = {
              name: letra,
              gradoId: gradoId,
              capacity: 30,
              shift: 'MANANA',
              status: 'ACTIVO'
            };

            return this.http.post<unknown>(
              this.seccionesUrl,
              datos
            );
          }),
          toArray(),
          switchMap(() => this.listarSecciones(gradoId))
        );
      })
    );
  }

  // =====================================================
  // ASEGURAR SECCIONES A Y B PARA TODOS LOS GRADOS
  // =====================================================

  asegurarSeccionesABTodosLosGrados(): Observable<Seccion[]> {
    return this.listarGrados().pipe(
      switchMap(grados =>
        from(grados).pipe(
          concatMap(grado =>
            this.asegurarSeccionesAB(grado.id)
          ),
          toArray(),
          map(grupos => grupos.flat())
        )
      )
    );
  }
}
