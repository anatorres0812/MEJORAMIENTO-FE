
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Nivel } from '../models/nivel.model';
import { Curso } from '../models/curso.model';
import { ActividadService } from './actividad.service';
import { environment } from '../../environments/environment';

interface CursoApi {
  id: string | number;
  nombre: string;
  nivel: string;
  descripcion?: string;
  horasSemanales?: number;
  profesorId?: number;
  estado: Curso['estado'];
}

type CursosResponse =
  | CursoApi[]
  | { value?: CursoApi[] | null };

@Injectable({ providedIn: 'root' })
export class CursoService {
  private readonly apiUrl = `${environment.apiUrl}/cursos`;

  private readonly http = inject(HttpClient);
  private readonly actividadService = inject(ActividadService);

  private readonly cursosSignal = signal<Curso[]>([]);
  readonly cursosActuales = this.cursosSignal.asReadonly();

  constructor() {
    this.loadFromBackend();
  }

  loadFromBackend(): void {
    this.http.get<CursosResponse>(this.apiUrl).subscribe({
      next: respuesta => {
        const datos: CursoApi[] = Array.isArray(respuesta)
          ? respuesta
          : respuesta.value ?? [];

        const cursos: Curso[] = datos.map(c => ({
          id: String(c.id),
          nombre: c.nombre,
          nivel: c.nivel as Nivel,
          descripcion: c.descripcion,
          horasSemanales: c.horasSemanales,
          profesorId: c.profesorId,
          estado: c.estado
        }));

        this.cursosSignal.set(cursos);

        console.log('Cursos cargados desde el backend:', cursos);
      },
      error: error => {
        console.error(
          'Error al cargar cursos del backend:',
          error
        );
      }
    });
  }

  getTodos(): Curso[] {
    return this.cursosSignal();
  }

  getPorNivel(nivel: Nivel): Curso[] {
    return this.cursosSignal().filter(c =>
      c.nivel === nivel && c.estado !== 'Inactivo'
    );
  }

  getPorId(cursoId: string): Curso | undefined {
    return this.cursosSignal().find(c => c.id === String(cursoId));
  }

  getPorIds(cursoIds: string[]): Curso[] {
    const ids = cursoIds.map(String);
    return this.cursosSignal().filter(c => ids.includes(c.id));
  }

  getPorProfesor(profesorId: number): Curso[] {
    return this.cursosSignal().filter(c =>
      Number(c.profesorId) === profesorId &&
      c.estado !== 'Inactivo'
    );
  }

  crear(_nombre: string, _nivel: Nivel): Curso {
    throw new Error(
      'La creación de cursos debe realizarse mediante el CRUD conectado al backend.'
    );
  }

  actualizar(_cursoId: string, _nombre: string): Curso {
    throw new Error(
      'La actualización de cursos debe realizarse mediante el CRUD conectado al backend.'
    );
  }
}
