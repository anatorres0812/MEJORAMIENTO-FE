
import { NivelEducativo, EstadoRegistro } from '../../../shared/interfaces';

export interface Nota {
  id: number;
  matriculaId: number;
  estudianteId: number;
  estudianteNombre?: string;
  estudianteCodigo?: string;
  competenciaId: number;
  competenciaNombre?: string;
  cursoId: number;
  cursoNombre?: string;
  nivelEducativo: NivelEducativo;
  gradoId: number;
  seccionId: number;
  periodoId: number;
  periodoNombre?: string;
  profesorId?: number;
  calificacion: string;
  observacion?: string;
  fechaRegistro: string;
  estado: EstadoRegistro;
}

export interface NotaForm {
  matriculaId: number;
  estudianteId: number;
  competenciaId: number;
  cursoId: number;
  nivelEducativo: NivelEducativo;
  gradoId: number;
  seccionId: number;
  periodoId: number;
  profesorId?: number;
  calificacion: string;
  observacion?: string;
}

export interface FiltroNotas {
  nivelEducativo?: NivelEducativo;
  gradoId?: number;
  seccionId?: number;
  cursoId?: number;
  periodoId?: number;
  estudianteId?: number;
}

export interface NotaEstudiante {
  estudianteId: number;
  estudianteNombre: string;
  estudianteCodigo: string;
  competencias: {
    competenciaId: number;
    competenciaNombre: string;
    calificacion: string;
    notaId?: number;
  }[];
}

export interface NotaDemo {
  id: number;
  estudianteId: number;
  estudianteNombre: string;
  estudianteCodigo: string;
  dni: string;
  nivel: string;
  grado: string;
  seccion: string;
  curso: string;
  bimestre: number;
  calificacion: number;
  fecha: string;
}
