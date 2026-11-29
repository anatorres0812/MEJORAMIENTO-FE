import { Nota, EstadoNota } from './nota-types';

export interface NotaDetallada extends Nota {
  cursoNombre: string;
  docenteNombre: string;
  estudianteNombre: string;
  estado: EstadoNota;
}
