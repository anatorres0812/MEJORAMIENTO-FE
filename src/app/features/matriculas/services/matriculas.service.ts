
import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import {
  Matricula,
  MatriculaForm,
  EstadoMatricula
} from '../interfaces/matricula.interface';

import { NivelEducativo } from '../../../shared/interfaces';
import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';

type ApiRecord = Record<string, unknown>;

interface MatriculaApiRequest {
  studentId?: number;
  educationLevel?: string;
  gradeId?: number;
  sectionId?: number;
  periodId?: number;
  academicYear?: number;
  enrollmentDate?: string;
  status?: string;
  guardianDni?: string;
  guardianFirstName?: string;
  guardianLastName?: string;
  guardianRelationship?: string;
  guardianPhone?: string;
}

function isApiRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value);
}

function readValue(
  record: ApiRecord,
  ...keys: string[]
): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }

  return undefined;
}

function readNumber(
  record: ApiRecord,
  fallback: number,
  ...keys: string[]
): number {
  const value = readValue(record, ...keys);
  const parsed = typeof value === 'number'
    ? value
    : Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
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

function readOptionalString(
  record: ApiRecord,
  ...keys: string[]
): string | undefined {
  const value = readValue(record, ...keys);

  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : undefined;
}

function isNivelEducativo(
  value: unknown
): value is NivelEducativo {
  return typeof value === 'string' &&
    ['INICIAL', 'PRIMARIA', 'SECUNDARIA'].includes(value);
}

function readNivelEducativo(
  record: ApiRecord,
  ...keys: string[]
): NivelEducativo {
  const value = readValue(record, ...keys);

  return isNivelEducativo(value) ? value : 'PRIMARIA';
}

function isEstadoMatricula(
  value: unknown
): value is EstadoMatricula {
  return typeof value === 'string' &&
    [
      'PENDIENTE',
      'MATRICULADO',
      'TRASLADADO',
      'RETIRADO',
      'ELIMINADO'
    ].includes(value);
}

function readEstadoMatricula(
  record: ApiRecord,
  ...keys: string[]
): EstadoMatricula {
  const value = readValue(record, ...keys);

  return isEstadoMatricula(value) ? value : 'MATRICULADO';
}

/**
 * Convierte los nombres del formulario Angular
 * al contrato JSON de Spring Boot.
 */
function toApiRequest(
  form: MatriculaForm
): MatriculaApiRequest {
  return {
    studentId: Number(form.estudianteId),
    educationLevel: form.nivelEducativo,
    gradeId: Number(form.gradoId),
    sectionId: Number(form.seccionId),
    periodId: Number(form.periodoId),
    academicYear: Number(form.anioAcademico),
    enrollmentDate: form.fechaMatricula,
    status: form.estado,

    guardianDni: form.dniApoderado?.trim() || undefined,
    guardianFirstName: form.nombresApoderado?.trim() || undefined,
    guardianLastName: form.apellidosApoderado?.trim() || undefined,
    guardianRelationship: form.parentescoApoderado?.trim() || undefined,
    guardianPhone: form.telefonoApoderado?.trim() || undefined
  };
}

/**
 * Convierte una edición parcial sin enviar valores undefined
 * como cero o cadenas vacías.
 */
function toApiPartialRequest(
  form: Partial<MatriculaForm>
): MatriculaApiRequest {
  const payload: MatriculaApiRequest = {};

  if (form.estudianteId !== undefined) {
    payload.studentId = Number(form.estudianteId);
  }

  if (form.nivelEducativo !== undefined) {
    payload.educationLevel = form.nivelEducativo;
  }

  if (form.gradoId !== undefined) {
    payload.gradeId = Number(form.gradoId);
  }

  if (form.seccionId !== undefined) {
    payload.sectionId = Number(form.seccionId);
  }

  if (form.periodoId !== undefined) {
    payload.periodId = Number(form.periodoId);
  }

  if (form.anioAcademico !== undefined) {
    payload.academicYear = Number(form.anioAcademico);
  }

  if (form.fechaMatricula !== undefined) {
    payload.enrollmentDate = form.fechaMatricula;
  }

  if (form.estado !== undefined) {
    payload.status = form.estado;
  }

  if (form.dniApoderado !== undefined) {
    payload.guardianDni = form.dniApoderado.trim();
  }

  if (form.nombresApoderado !== undefined) {
    payload.guardianFirstName = form.nombresApoderado.trim();
  }

  if (form.apellidosApoderado !== undefined) {
    payload.guardianLastName = form.apellidosApoderado.trim();
  }

  if (form.parentescoApoderado !== undefined) {
    payload.guardianRelationship = form.parentescoApoderado.trim();
  }

  if (form.telefonoApoderado !== undefined) {
    payload.guardianPhone = form.telefonoApoderado.trim();
  }

  return payload;
}

/**
 * Convierte la respuesta de Spring Boot
 * al modelo utilizado por Angular.
 */
function mapMatricula(raw: unknown): Matricula {
  if (!isApiRecord(raw)) {
    throw new Error('Respuesta de matrícula inválida.');
  }

  return {
    id: readNumber(raw, 0, 'id', 'enrollmentId'),

    estudianteId: readNumber(
      raw, 0, 'estudianteId', 'studentId'
    ),

    estudianteNombres: readOptionalString(
      raw, 'estudianteNombres', 'studentFirstName', 'firstName'
    ),

    estudianteApellidos: readOptionalString(
      raw, 'estudianteApellidos', 'studentLastName', 'lastName'
    ),

    estudianteDni: readOptionalString(
      raw, 'estudianteDni', 'studentDni', 'documentNumber'
    ),

    estudianteCodigo: readOptionalString(
      raw, 'estudianteCodigo', 'studentCode'
    ),

    estudianteFechaNacimiento: readOptionalString(
      raw, 'estudianteFechaNacimiento', 'studentBirthDate'
    ),

    estudianteGenero: readOptionalString(
      raw, 'estudianteGenero', 'studentGender'
    ),

    nivelEducativo: readNivelEducativo(
      raw, 'nivelEducativo', 'educationLevel'
    ),

    gradoId: readNumber(
      raw, 0, 'gradoId', 'gradeId'
    ),

    gradoNombre: readOptionalString(
      raw, 'gradoNombre', 'gradeName'
    ),

    seccionId: readNumber(
      raw, 0, 'seccionId', 'sectionId'
    ),

    seccionNombre: readOptionalString(
      raw, 'seccionNombre', 'sectionName'
    ),

    periodoId: readNumber(
      raw, 0, 'periodoId', 'periodId'
    ),

    periodoNombre: readOptionalString(
      raw, 'periodoNombre', 'periodName'
    ),

    anioAcademico: readNumber(
      raw, 0, 'anioAcademico', 'academicYear'
    ),

    fechaMatricula: readString(
      raw, '', 'fechaMatricula', 'enrollmentDate'
    ),

    estado: readEstadoMatricula(
      raw, 'estado', 'status'
    ),

    dniApoderado: readOptionalString(
      raw, 'dniApoderado', 'guardianDni'
    ),

    nombresApoderado: readOptionalString(
      raw, 'nombresApoderado', 'guardianFirstName'
    ),

    apellidosApoderado: readOptionalString(
      raw, 'apellidosApoderado', 'guardianLastName'
    ),

    parentescoApoderado: readOptionalString(
      raw, 'parentescoApoderado', 'guardianRelationship'
    ),

    telefonoApoderado: readOptionalString(
      raw, 'telefonoApoderado', 'guardianPhone'
    )
  };
}

@Injectable({ providedIn: 'root' })
export class MatriculasService {
  private readonly url =
    `${environment.apiUrl}/matriculas`;

  private readonly datos = signal<Matricula[]>([]);

  constructor(
    private readonly http: HttpClient
  ) {}

  // LISTAR MATRÍCULAS
  listar(filtros?: {
    periodoId?: number;
    estudianteId?: number;
    anio?: number;
  }): Observable<Matricula[]> {
    let params = new HttpParams();

    if (filtros?.periodoId) {
      params = params.set(
        'periodoId',
        String(filtros.periodoId)
      );
    }

    if (filtros?.estudianteId) {
      params = params.set(
        'estudianteId',
        String(filtros.estudianteId)
      );
    }

    if (filtros?.anio) {
      params = params.set(
        'anio',
        String(filtros.anio)
      );
    }

    return this.http.get<unknown>(
      this.url,
      { params }
    ).pipe(
      map(response =>
        extractArray(response, isApiRecord).map(mapMatricula)
      ),
      tap(enrollments =>
        this.datos.set(enrollments)
      )
    );
  }

  // LISTAR MATRÍCULAS ELIMINADAS
  listarEliminados(): Observable<Matricula[]> {
    return this.http.get<unknown>(
      `${this.url}/eliminados`
    ).pipe(
      map(response =>
        extractArray(response, isApiRecord).map(mapMatricula)
      ),
      tap(enrollments =>
        this.datos.set(enrollments)
      )
    );
  }

  // OBTENER UNA MATRÍCULA
  obtener(id: number): Observable<Matricula> {
    return this.http.get<unknown>(
      `${this.url}/${id}`
    ).pipe(
      map(mapMatricula)
    );
  }

  // CREAR MATRÍCULA
  crear(form: MatriculaForm): Observable<Matricula> {
    const payload = toApiRequest(form);

    console.log(
      '[MATRICULA] Payload enviado:',
      payload
    );

    return this.http.post<unknown>(
      this.url,
      payload
    ).pipe(
      map(mapMatricula),
      tap(enrollment =>
        this.datos.update(list => [
          ...list,
          enrollment
        ])
      )
    );
  }

  // EDITAR MATRÍCULA
  editar(
    id: number,
    form: Partial<MatriculaForm>
  ): Observable<Matricula> {
    const payload = toApiPartialRequest(form);

    return this.http.put<unknown>(
      `${this.url}/${id}`,
      payload
    ).pipe(
      map(mapMatricula),
      tap(updated =>
        this.datos.update(list =>
          list.map(enrollment =>
            enrollment.id === id
              ? updated
              : enrollment
          )
        )
      )
    );
  }

  // ELIMINAR MATRÍCULA
  eliminar(id: number): Observable<unknown> {
    return this.http.delete<unknown>(
      `${this.url}/${id}`
    ).pipe(
      tap(() =>
        this.datos.update(list =>
          list.map(enrollment =>
            enrollment.id === id
              ? {
                  ...enrollment,
                  estado: 'ELIMINADO'
                }
              : enrollment
          )
        )
      )
    );
  }

  // RESTAURAR MATRÍCULA
  restaurar(id: number): Observable<Matricula> {
    return this.http.patch<unknown>(
      `${this.url}/${id}/restaurar`,
      {}
    ).pipe(
      map(mapMatricula),
      tap(restored =>
        this.datos.update(list =>
          list.map(enrollment =>
            enrollment.id === id
              ? restored
              : enrollment
          )
        )
      )
    );
  }

  // OBTENER DATOS EN MEMORIA
  getDatos() {
    return this.datos;
  }

  // IMPORTAR MATRÍCULAS
  importar(
    archivo: File
  ): Observable<ImportacionMatriculaResultado> {
    const formData = new FormData();
    formData.append('file', archivo);

    return this.http.post<ImportacionMatriculaResultado>(
      `${this.url}/importar`,
      formData
    );
  }

  // EXPORTAR EXCEL
  exportarExcel(): void {
    this.http.get(
      `${this.url}/exportar/excel`,
      { responseType: 'blob' }
    ).subscribe({
      next: blob =>
        descargarArchivo(
          blob,
          'matriculas.xlsx',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        ),
      error: error =>
        console.error(
          'Error al exportar Excel:',
          error
        )
    });
  }

  // EXPORTAR PDF
  exportarPdf(): void {
    this.http.get(
      `${this.url}/exportar/pdf`,
      { responseType: 'blob' }
    ).subscribe({
      next: blob =>
        descargarArchivo(
          blob,
          'matriculas.pdf',
          'application/pdf'
        ),
      error: error =>
        console.error(
          'Error al exportar PDF:',
          error
        )
    });
  }
}

export interface ImportacionMatriculaResultado {
  totalLeidos: number;
  importados: number;
  rechazados: number;
  errores: string[];
}

// DESCARGAR ARCHIVOS
function descargarArchivo(
  blob: Blob,
  nombre: string,
  tipo: string
): void {
  const url = URL.createObjectURL(
    new Blob([blob], { type: tipo })
  );

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = nombre;
  anchor.click();

  URL.revokeObjectURL(url);
}
