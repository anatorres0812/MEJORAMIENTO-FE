
import {
  NivelEducativo,
  EstadoRegistro
} from '../../../shared/interfaces';

/**
 * Información de una competencia registrada.
 * Los grados se obtienen del curso asociado.
 */
export interface Competencia {
  id: number;
  codigo: string;
  nombre: string;
  descripcion?: string;

  cursoId: number;
  cursoNombre?: string;

  nivel: NivelEducativo;

  gradoIds: number[];
  gradoNombres?: string[];

  estado: EstadoRegistro;
}

/**
 * Datos enviados al backend para crear o actualizar
 * una competencia.
 *
 * Los grados no se envían porque se heredan del curso.
 */
export interface CompetenciaForm {
  codigo: string;
  nombre: string;
  descripcion?: string;
  cursoId: number;
  nivel: NivelEducativo;
}
