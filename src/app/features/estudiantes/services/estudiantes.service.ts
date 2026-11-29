import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { Estudiante, EstudianteForm } from '../interfaces/estudiante.interface';
import { NivelEducativo, EstadoRegistro, TipoDocumento } from '../../../shared/interfaces';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

// ─────────────────────────────────────────────────────────────────────────────
// Normaliza un objeto crudo del backend al modelo Estudiante del frontend.
// Tolera múltiples nombres de campo que distintas versiones del backend
// pueden devolver (camelCase, snake_case, nombres abreviados, objetos anidados).
// ─────────────────────────────────────────────────────────────────────────────
function normalizar(raw: Record<string, unknown>): Estudiante {
  // Helpers internos
  const str  = (...keys: string[]) =>
    keys.map(k => raw[k]).find(v => v != null && v !== '') as string ?? '';

  const num  = (...keys: string[]) => {
    const v = keys.map(k => raw[k]).find(v => v != null);
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const obj  = (key: string) =>
    raw[key] && typeof raw[key] === 'object' ? raw[key] as Record<string, unknown> : null;

  // — nivel educativo —
  const nivelStrDirecto = str('nivelEducativo', 'nivel', 'nivel_educativo', 'educationLevel');
  const nivelObjNombre  = ((obj('nivelEducativo') ?? obj('nivel')) ?? {}  as Record<string, unknown>)['nombre'] as string ?? '';
  const nivelRaw        = nivelStrDirecto || nivelObjNombre;
  const nivelMap: Record<string, NivelEducativo> = {
    inicial: 'INICIAL', primaria: 'PRIMARIA', secundaria: 'SECUNDARIA',
    INICIAL: 'INICIAL', PRIMARIA: 'PRIMARIA', SECUNDARIA: 'SECUNDARIA',
  };
  const nivelEducativo = (nivelMap[nivelRaw] ?? nivelMap[nivelRaw?.toUpperCase()]) as NivelEducativo | undefined;

  // — grado —
  const gradoObj = obj('grado') ?? obj('gradoInfo');
  const gradoId  = gradoObj
    ? (Number(gradoObj['id']) || null)
    : (num('gradoId', 'grado_id', 'idGrado') ?? null);
  const gradoNombre = gradoObj
    ? (gradoObj['nombre'] as string ?? gradoObj['descripcion'] as string ?? '')
    : str('gradoNombre', 'nombreGrado', 'grado_nombre', 'gradeName');

  // — sección —
  const seccionObj = obj('seccion') ?? obj('seccionInfo');
  const seccionId  = seccionObj
    ? (Number(seccionObj['id']) || null)
    : (num('seccionId', 'seccion_id', 'idSeccion') ?? null);
  const seccionNombre = seccionObj
    ? (seccionObj['nombre'] as string ?? seccionObj['descripcion'] as string ?? '')
    : str('seccionNombre', 'nombreSeccion', 'seccion_nombre', 'sectionName');

  // — apoderado —
  const apoderadoObj = (obj('apoderado') ?? obj('apoderadoInfo'));
  const nombresApoderado = apoderadoObj
    ? String(apoderadoObj['firstName'] ?? apoderadoObj['nombres'] ?? '')
    : str('guardianFirstName', 'nombresApoderado', 'nombres_apoderado');

  const apellidosApoderado = apoderadoObj
    ? String(apoderadoObj['lastName'] ?? apoderadoObj['apellidos'] ?? '')
    : str('guardianLastName', 'apellidosApoderado', 'apellidos_apoderado');

  const nombreApoderado = apoderadoObj
    ? (
        String(apoderadoObj['nombre'] ?? '') ||
        [nombresApoderado, apellidosApoderado].filter(Boolean).join(' ')
      )
    : (
        str('guardianName', 'nombreApoderado', 'nombre_apoderado', 'apoderado') ||
        [nombresApoderado, apellidosApoderado].filter(Boolean).join(' ')
      );
  const telefonoApoderado = apoderadoObj
    ? ((apoderadoObj['telefono'] as string) || (apoderadoObj['celular'] as string) || '')
    : str('telefonoApoderado', 'telefono_apoderado', 'telefonoTutor', 'guardianPhone');
  const relacionApoderado = apoderadoObj
    ? ((apoderadoObj['relacion'] as string) || (apoderadoObj['parentesco'] as string) || '')
    : str('relacionApoderado', 'relacion_apoderado', 'parentesco', 'guardianRelationship', 'guardianRelation');
  const tipoDocumentoApoderado = (
    (apoderadoObj?.['documentType'] as string) ||
    str('guardianDocumentType', 'guardian_document_type', 'tipoDocumentoApoderado')
  ) as TipoDocumento || undefined;
  const numeroDocumentoApoderado =
    (apoderadoObj?.['documentNumber'] as string) ||
    str('guardianDocumentNumber', 'guardian_document_number', 'numeroDocumentoApoderado');
  const emailApoderado =
    (apoderadoObj?.['email'] as string) ||
    str('guardianEmail', 'guardian_email', 'emailApoderado');

  // — estado —
  const estadoRaw = str('estado', 'status');
  const estadoMap: Record<string, EstadoRegistro> = {
    activo: 'ACTIVO', active: 'ACTIVO', activado: 'ACTIVO',
    inactivo: 'INACTIVO', inactive: 'INACTIVO',
    eliminado: 'ELIMINADO', deleted: 'ELIMINADO', borrado: 'ELIMINADO',
  };
  const estado: EstadoRegistro =
    (estadoMap[estadoRaw?.toLowerCase()] ?? estadoRaw as EstadoRegistro) || 'ACTIVO';

  return {
    id:              Number(raw['id']),
    codigo:          str('codigo', 'codigoEstudiante', 'codigo_estudiante', 'studentCode') || undefined,
    tipoDocumento:   (str('tipoDocumento', 'tipo_documento', 'tipoDoc', 'documentType') || 'DNI') as TipoDocumento,
    numeroDocumento: str('numeroDocumento', 'numero_documento', 'dni', 'documento', 'documentNumber'),
    nombres:         str('nombres', 'nombre', 'firstName', 'first_name'),
    apellidos:       str('apellidos', 'apellido', 'lastName', 'last_name'),
    fechaNacimiento: str('fechaNacimiento', 'fecha_nacimiento', 'fechaNac', 'birthDate'),
    genero:          (str('genero', 'género', 'sexo', 'gender') as 'M' | 'F') || 'M',
    nombreApoderado,
    nombresApoderado,
    apellidosApoderado,
    telefonoApoderado,
    relacionApoderado,
    tipoDocumentoApoderado,
    numeroDocumentoApoderado: numeroDocumentoApoderado || undefined,
    emailApoderado: emailApoderado || undefined,
    nivelEducativo,
    gradoId,
    seccionId,
    gradoNombre:     gradoNombre || undefined,
    seccionNombre:   seccionNombre || undefined,
    estado,
  };
}

/** Comprueba que la respuesta es un objeto plano (no null ni array). */
function esObjetoRespuesta(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Valida el cuerpo de una respuesta de detalle/creación/edición/restauración:
 * debe ser un objeto con un id numérico. Lanza un error de protocolo si la
 * respuesta está vacía o no tiene la forma esperada, en vez de fabricar un
 * modelo con valores por defecto a partir de nada.
 */
function validarCuerpoEstudiante(raw: Record<string, unknown>): void {
  const id = raw['id'];
  if (id == null || Number.isNaN(Number(id))) {
    throw new Error('La respuesta del servidor no contiene un estudiante válido.');
  }
}

/**
 * Convierte EstudianteForm (nombres del frontend) al payload que espera el backend.
 * El backend usa: studentCode, documentType, documentNumber, firstName, lastName,
 * birthDate, gender, guardianDocumentType, guardianDocumentNumber,
 * guardianFirstName, guardianLastName, guardianPhone, guardianEmail,
 * guardianRelationship, educationLevel, gradoId, seccionId.
 */
function toBackendPayload(form: EstudianteForm): Record<string, unknown> {
  return {
    studentCode:      form.codigoEstudiante ?? '',
    documentType:     form.tipoDocumento,
    documentNumber:   form.numeroDocumento,
    firstName:        form.nombres,
    lastName:         form.apellidos,
    birthDate:        form.fechaNacimiento,
    gender:           form.genero,
    guardianDocumentType:   form.tipoDocumentoApoderado,
    guardianDocumentNumber: form.numeroDocumentoApoderado,
    guardianFirstName:      form.nombresApoderado,
    guardianLastName:       form.apellidosApoderado,
    guardianPhone:          form.telefonoApoderado,
    guardianEmail:          form.emailApoderado ?? null,
    guardianRelationship:   form.relacionApoderado,
    educationLevel:   form.nivelEducativo ?? null,
    gradoId:          form.gradoId ?? null,
    seccionId:        form.seccionId ?? null,
  };
}

/** Valida la forma de la respuesta y la normaliza al modelo Estudiante. */
function normalizarRespuesta(r: unknown): Estudiante {
  if (!esObjetoRespuesta(r)) {
    throw new Error('La respuesta del servidor no es válida.');
  }
  validarCuerpoEstudiante(r);
  return normalizar(r);
}

@Injectable({ providedIn: 'root' })
export class EstudiantesService {

  private readonly url = `${environment.apiUrl}/estudiantes`;
  private datos = signal<Estudiante[]>([]);

  constructor(private http: HttpClient) {}

  private mapear(raw: unknown[]): Estudiante[] {
    return raw.map(r => normalizar(r as Record<string, unknown>));
  }

  listar(filtros?: {
    busqueda?: string;
    nivel?: NivelEducativo;
    gradoId?: number;
    estado?: string;
  }): Observable<Estudiante[]> {
    let params = new HttpParams();
    if (filtros?.busqueda) params = params.set('busqueda', filtros.busqueda);
    if (filtros?.nivel)    params = params.set('nivel',    filtros.nivel);
    if (filtros?.gradoId)  params = params.set('gradoId',  String(filtros.gradoId));

    const endpoint = filtros?.estado === 'ACTIVO'
      ? `${this.url}/activos`
      : filtros?.estado === 'INACTIVO'
        ? `${this.url}/inactivos`
        : this.url;

    return this.http.get<unknown>(endpoint, { params }).pipe(
      map(r => this.mapear(extractArray(r))),
      tap(data => this.datos.set(data))
    );
  }

  listarEliminados(): Observable<Estudiante[]> {
    return this.http.get<unknown>(`${this.url}/eliminados`).pipe(
      map(r => this.mapear(extractArray(r))),
      tap(data => this.datos.set(data))
    );
  }

  obtener(id: number): Observable<Estudiante> {
    return this.http.get<unknown>(`${this.url}/${id}`).pipe(
      map(r => normalizarRespuesta(r))
    );
  }

  crear(form: EstudianteForm): Observable<Estudiante> {
    const payload = toBackendPayload(form);
    console.log('[EstudiantesService] crear →', JSON.stringify(payload));
    return this.http.post<unknown>(this.url, payload).pipe(
      map(r => normalizarRespuesta(r)),
      tap(nuevo => this.datos.update(list => [...list, nuevo]))
    );
  }

  editar(id: number, form: EstudianteForm): Observable<Estudiante> {
    const payload = toBackendPayload(form);
    console.log('[EstudiantesService] editar →', id, JSON.stringify(payload));
    return this.http.put<unknown>(`${this.url}/${id}`, payload).pipe(
      map(r => normalizarRespuesta(r)),
      tap(act => this.datos.update(list => list.map(e => e.id === id ? act : e)))
    );
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete<unknown>(`${this.url}/${id}`).pipe(
      tap(() =>
        this.datos.update(list =>
          list.map(e =>
            e.id === id ? { ...e, estado: 'ELIMINADO' as const } : e
          )
        )
      )
    );
  }

  restaurar(id: number): Observable<Estudiante> {
    return this.http.patch<unknown>(`${this.url}/${id}/restaurar`, {}).pipe(
      map(r => normalizarRespuesta(r)),
      tap(act => this.datos.update(list => list.map(e => e.id === id ? act : e)))
    );
  }

  getDatos() { return this.datos; }

  // ── Importacion ──────────────────────────────────────────────────────────

  importar(archivo: File): Observable<ImportacionResultado> {
    const formData = new FormData();
    formData.append('file', archivo);
    return this.http.post<ImportacionResultado>(`${this.url}/importar`, formData);
  }

  // ── Exportacion ──────────────────────────────────────────────────────────

  exportarExcel(): void {
    this.http.get(`${this.url}/exportar/excel`, { responseType: 'blob' }).subscribe({
      next: blob => descargarArchivo(blob, 'estudiantes.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
      error: () => console.error('Error al exportar Excel')
    });
  }

  exportarPdf(): void {
    this.http.get(`${this.url}/exportar/pdf`, { responseType: 'blob' }).subscribe({
      next: blob => descargarArchivo(blob, 'estudiantes.pdf', 'application/pdf'),
      error: () => console.error('Error al exportar PDF')
    });
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────

export interface ImportacionResultado {
  totalLeidos: number;
  importados:  number;
  rechazados:  number;
  errores:     string[];
}

function descargarArchivo(blob: Blob, nombre: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([blob], { type: tipo }));
  const a   = document.createElement('a');
  a.href    = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}
