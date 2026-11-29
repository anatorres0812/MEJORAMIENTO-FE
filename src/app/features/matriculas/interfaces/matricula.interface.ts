import { NivelEducativo } from '../../../shared/interfaces';

export type EstadoMatricula =
  | 'PENDIENTE'
  | 'MATRICULADO'
  | 'TRASLADADO'
  | 'RETIRADO'
  | 'ELIMINADO';

export const ESTADO_MATRICULA = {
  PENDIENTE: 'PENDIENTE' as EstadoMatricula,
  MATRICULADO: 'MATRICULADO' as EstadoMatricula,
  TRASLADADO: 'TRASLADADO' as EstadoMatricula,
  RETIRADO: 'RETIRADO' as EstadoMatricula,
  ELIMINADO: 'ELIMINADO' as EstadoMatricula
} satisfies Record<string, EstadoMatricula>;

export interface Matricula {
  id: number;

  estudianteId: number;
  estudianteNombres?: string;
  estudianteApellidos?: string;
  estudianteDni?: string;
  estudianteCodigo?: string;
  estudianteFechaNacimiento?: string;
  estudianteGenero?: string;

  nivelEducativo: NivelEducativo;
  gradoId: number;
  gradoNombre?: string;
  seccionId: number;
  seccionNombre?: string;
  periodoId: number;
  periodoNombre?: string;
  anioAcademico: number;
  fechaMatricula: string;
  estado: EstadoMatricula;

  dniApoderado?: string;
  nombresApoderado?: string;
  apellidosApoderado?: string;
  parentescoApoderado?: string;
  telefonoApoderado?: string;
}

export interface MatriculaForm {
  estudianteId: number;

  nivelEducativo: NivelEducativo;
  gradoId: number;
  seccionId: number;
  periodoId: number;
  anioAcademico: number;
  fechaMatricula: string;
  estado: EstadoMatricula;

  dniApoderado?: string;
  nombresApoderado?: string;
  apellidosApoderado?: string;
  parentescoApoderado?: string;
  telefonoApoderado?: string;
}