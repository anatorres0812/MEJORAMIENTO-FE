import { NivelEducativo } from '../../shared/interfaces';
import {
  Matricula,
  MatriculaForm,
  EstadoMatricula
} from './interfaces/matricula.interface';

export interface MatriculaFilter {
  busqueda: string;
  anio: string;
  nivel: string;
  estado: string;
}

export function applyMatriculaFilter(
  records: Matricula[],
  filter: MatriculaFilter,
  showDeleted: boolean
): Matricula[] {
  let result = showDeleted
    ? records.filter(m => m.estado === 'ELIMINADO')
    : records.filter(m => m.estado !== 'ELIMINADO');

  if (filter.nivel) {
    result = result.filter(
      m => m.nivelEducativo === filter.nivel
    );
  }

  if (!showDeleted && filter.estado) {
    result = result.filter(
      m => m.estado === filter.estado
    );
  }

  if (filter.anio) {
    result = result.filter(
      m => String(m.anioAcademico) === filter.anio
    );
  }

  const q = filter.busqueda.trim().toLowerCase();

  if (q) {
    result = result.filter(m =>
      (m.estudianteDni ?? '').toLowerCase().includes(q) ||
      (m.estudianteNombres ?? '').toLowerCase().includes(q) ||
      (m.estudianteApellidos ?? '').toLowerCase().includes(q) ||
      (m.estudianteCodigo ?? '').toLowerCase().includes(q)
    );
  }

  return result;
}

export function paginateRecords<T>(
  records: T[],
  page: number,
  pageSize: number
): T[] {
  const start = (page - 1) * pageSize;
  return records.slice(start, start + pageSize);
}

export function buildMatriculaForm(v: {
  estudianteId?: number | null;
  nivelEducativo?: string | null;
  gradoId?: number | null;
  seccionId?: number | null;
  periodoId?: number | null;
  anioAcademico?: number | null;
  fechaMatricula?: string | null;
  estado?: string | null;
  dniApoderado?: string | null;
  nombresApoderado?: string | null;
  apellidosApoderado?: string | null;
  parentescoApoderado?: string | null;
  telefonoApoderado?: string | null;
}): MatriculaForm {
  return {
    estudianteId: Number(v.estudianteId),
    nivelEducativo: v.nivelEducativo as NivelEducativo,
    gradoId: Number(v.gradoId),
    seccionId: Number(v.seccionId),
    periodoId: Number(v.periodoId),
    anioAcademico: Number(v.anioAcademico),
    fechaMatricula: v.fechaMatricula!,
    estado: v.estado as EstadoMatricula,

    dniApoderado: v.dniApoderado?.trim() || undefined,
    nombresApoderado: v.nombresApoderado?.trim() || undefined,
    apellidosApoderado: v.apellidosApoderado?.trim() || undefined,
    parentescoApoderado: v.parentescoApoderado?.trim() || undefined,
    telefonoApoderado: v.telefonoApoderado?.trim() || undefined
  };
}