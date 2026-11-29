
export type NivelEducativo = 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA';

export interface Grado {
  id: number;
  nombre: string;
  nivel: NivelEducativo;
  orden: number;
  descripcion?: string;
  estado: string;
}

export interface Seccion {
  id: number;
  nombre: string;
  gradoId: number;
  gradoNombre?: string;
  nivel?: NivelEducativo;
  capacidad: number;
  turno: string;
  estado: string;
}
