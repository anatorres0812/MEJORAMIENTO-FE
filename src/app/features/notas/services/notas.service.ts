
import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import {
  Nota,
  NotaForm,
  FiltroNotas,
  NotaDemo
} from '../interfaces/nota.interface';

import { environment } from '../../../environments/environment';
import { extractArray } from '../../../core/models/api-response.model';
import {
  NivelEducativo,
  EstadoRegistro
} from '../../../shared/interfaces';

type ApiRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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
  ...keys: string[]
): number {
  const value = readValue(record, ...keys);
  const parsed = typeof value === 'number' ? value : Number(value);

  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric field: ${keys[0]}`);
  }

  return parsed;
}

function readOptionalNumber(
  record: ApiRecord,
  ...keys: string[]
): number | undefined {
  const value = readValue(record, ...keys);

  if (value === undefined || value === '') {
    return undefined;
  }

  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function readString(
  record: ApiRecord,
  fallback: string,
  ...keys: string[]
): string {
  const value = readValue(record, ...keys);

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return fallback;
}

function readOptionalString(
  record: ApiRecord,
  ...keys: string[]
): string | undefined {
  const value = readValue(record, ...keys);

  return typeof value === 'string' ? value : undefined;
}

function isEducationLevel(value: unknown): value is NivelEducativo {
  return value === 'INICIAL' ||
    value === 'PRIMARIA' ||
    value === 'SECUNDARIA';
}

function isRecordStatus(value: unknown): value is EstadoRegistro {
  return value === 'ACTIVO' ||
    value === 'INACTIVO' ||
    value === 'ELIMINADO';
}

function mapNota(raw: unknown): Nota {
  if (!isRecord(raw)) {
    throw new Error('Invalid grade response: expected an object.');
  }

  const educationLevel = readValue(
    raw,
    'nivelEducativo',
    'educationLevel'
  );

  if (!isEducationLevel(educationLevel)) {
    throw new Error('Invalid education level in grade response.');
  }

  const status = readValue(raw, 'estado', 'status') ?? 'ACTIVO';

  if (!isRecordStatus(status)) {
    throw new Error('Invalid status in grade response.');
  }

  return {
    id: readNumber(raw, 'id'),
    matriculaId: readNumber(raw, 'matriculaId', 'enrollmentId'),
    estudianteId: readNumber(raw, 'estudianteId', 'studentId'),
    estudianteNombre: readOptionalString(
      raw,
      'estudianteNombre',
      'studentName'
    ),
    estudianteCodigo: readOptionalString(
      raw,
      'estudianteCodigo',
      'studentCode'
    ),
    competenciaId: readNumber(raw, 'competenciaId', 'competencyId'),
    competenciaNombre: readOptionalString(
      raw,
      'competenciaNombre',
      'competencyName'
    ),
    cursoId: readNumber(raw, 'cursoId', 'courseId'),
    cursoNombre: readOptionalString(raw, 'cursoNombre', 'courseName'),
    nivelEducativo: educationLevel,
    gradoId: readNumber(raw, 'gradoId', 'gradeId'),
    seccionId: readNumber(raw, 'seccionId', 'sectionId'),
    periodoId: readNumber(raw, 'periodoId', 'periodId'),
    periodoNombre: readOptionalString(raw, 'periodoNombre', 'periodName'),
    profesorId: readOptionalNumber(raw, 'profesorId', 'teacherId'),
    calificacion: readString(
      raw,
      '',
      'calificacion',
      'score',
      'notes'
    ),
    observacion: readOptionalString(raw, 'observacion', 'observation'),
    fechaRegistro: readString(
      raw,
      '',
      'fechaRegistro',
      'registrationDate'
    ),
    estado: status
  };
}

@Injectable({
  providedIn: 'root'
})
export class NotasService {
  private readonly url = `${environment.apiUrl}/notas`;
  private readonly datos = signal<Nota[]>([]);

  private readonly demoInicial: NotaDemo[] = [
    ...this.crearNotasEstudiante(
      1, 'Mateo Ramírez Torres', 'EST-001', '74125836',
      'Inicial', '4 años', 'A',
      [15, 16, 14, 17],
      [16, 17, 15, 18],
      [14, 15, 16, 15],
      [17, 16, 18, 17]
    ),
    ...this.crearNotasEstudiante(
      2, 'Sofía Fernández García', 'EST-002', '75236914',
      'Primaria', '5.º grado', 'B',
      [18, 17, 19, 18],
      [17, 18, 18, 19],
      [16, 17, 18, 17],
      [19, 18, 17, 18]
    ),
    ...this.crearNotasEstudiante(
      3, 'Juan Pérez Mendoza', 'EST-003', '12345678',
      'Secundaria', '3.º grado', 'A',
      [14, 15, 12, 16],
      [17, 15, 16, 18],
      [10, 12, 9, 11],
      [13, 14, 15, 16]
    )
  ];

  private readonly demo = signal<NotaDemo[]>(this.demoInicial);

  constructor(private readonly http: HttpClient) {}

  private crearNotasEstudiante(
    estudianteId: number,
    estudianteNombre: string,
    estudianteCodigo: string,
    dni: string,
    nivel: string,
    grado: string,
    seccion: string,
    matematica: number[],
    comunicacion: number[],
    ciencia: number[],
    personal: number[]
  ): NotaDemo[] {
    const courses = [
      { nombre: 'Matemática', notas: matematica },
      { nombre: 'Comunicación', notas: comunicacion },
      { nombre: 'Ciencia y Tecnología', notas: ciencia },
      { nombre: 'Personal Social', notas: personal }
    ];

    return courses.flatMap((course, index) =>
      course.notas.map((calificacion, i) => ({
        id: estudianteId * 100 + index * 10 + i + 1,
        estudianteId,
        estudianteNombre,
        estudianteCodigo,
        dni,
        nivel,
        grado,
        seccion,
        curso: course.nombre,
        bimestre: i + 1,
        calificacion,
        fecha: `2026-${['03-30', '06-30', '09-30', '11-20'][i]}`
      }))
    );
  }

  listar(filtros?: FiltroNotas): Observable<Nota[]> {
    let params = new HttpParams();

    if (filtros?.nivelEducativo) {
      params = params.set('nivelEducativo', filtros.nivelEducativo);
    }
    if (filtros?.gradoId) {
      params = params.set('gradoId', String(filtros.gradoId));
    }
    if (filtros?.seccionId) {
      params = params.set('seccionId', String(filtros.seccionId));
    }
    if (filtros?.cursoId) {
      params = params.set('cursoId', String(filtros.cursoId));
    }
    if (filtros?.periodoId) {
      params = params.set('periodoId', String(filtros.periodoId));
    }
    if (filtros?.estudianteId) {
      params = params.set('estudianteId', String(filtros.estudianteId));
    }

    return this.http.get<unknown>(this.url, { params }).pipe(
      map((response: unknown): Nota[] =>
        extractArray(response, isRecord).map(mapNota)
      ),
      tap((notas: Nota[]) => this.datos.set(notas))
    );
  }

  obtener(id: number): Observable<Nota> {
    return this.http.get<unknown>(`${this.url}/${id}`).pipe(
      map(mapNota)
    );
  }

  crear(form: NotaForm): Observable<Nota> {
    return this.http.post<unknown>(this.url, form).pipe(
      map(mapNota),
      tap((newGrade: Nota) =>
        this.datos.update(list => [...list, newGrade])
      )
    );
  }

  crearLote(forms: NotaForm[]): Observable<Nota[]> {
    return this.http.post<unknown>(`${this.url}/lote`, forms).pipe(
      map((response: unknown): Nota[] =>
        extractArray(response, isRecord).map(mapNota)
      ),
      tap((newGrades: Nota[]) =>
        this.datos.update(list => [...list, ...newGrades])
      )
    );
  }

  editar(id: number, form: Partial<NotaForm>): Observable<Nota> {
    return this.http.put<unknown>(`${this.url}/${id}`, form).pipe(
      map(mapNota),
      tap((updatedGrade: Nota) =>
        this.datos.update(list =>
          list.map(grade => grade.id === id ? updatedGrade : grade)
        )
      )
    );
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete<unknown>(`${this.url}/${id}`).pipe(
      tap(() =>
        this.datos.update(list =>
          list.map(grade => grade.id === id
            ? { ...grade, estado: 'ELIMINADO' }
            : grade
          )
        )
      )
    );
  }

  restaurar(id: number): Observable<Nota> {
    return this.http.patch<unknown>(`${this.url}/${id}/restaurar`, {}).pipe(
      map(mapNota),
      tap((restoredGrade: Nota) =>
        this.datos.update(list =>
          list.map(grade => grade.id === id ? restoredGrade : grade)
        )
      )
    );
  }

  obtenerDatos(): Nota[] {
    return this.datos();
  }

  listarDemo(): NotaDemo[] {
    return this.demo();
  }

  obtenerDemoPorEstudiante(estudianteId: number): NotaDemo[] {
    return this.demo().filter(
      grade => grade.estudianteId === estudianteId
    );
  }

  actualizarNotaDemo(id: number, calificacion: number): void {
    this.demo.update(list =>
      list.map(grade =>
        grade.id === id ? { ...grade, calificacion } : grade
      )
    );
  }

  promedioDemo(estudianteId: number): number {
    const grades = this.obtenerDemoPorEstudiante(estudianteId);

    if (grades.length === 0) {
      return 0;
    }

    return grades.reduce(
      (sum, grade) => sum + grade.calificacion,
      0
    ) / grades.length;
  }
}
