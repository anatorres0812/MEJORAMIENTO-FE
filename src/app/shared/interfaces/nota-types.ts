/**
 * Domain types for academic grades and assessments.
 * Kept in `shared/interfaces` so both `core` services and `shared`
 * components can import from a neutral layer without creating a
 * shared → core dependency.
 */

export type EstadoNota = 'Aprobado' | 'Desaprobado';

export type EstadoSiagie =
  | 'Logro destacado'
  | 'Logro esperado'
  | 'En proceso'
  | 'En inicio';

export type PeriodoBimestre =
  | 'I Bimestre'
  | 'II Bimestre'
  | 'III Bimestre'
  | 'IV Bimestre';

export type Calificacion = 'AD' | 'A' | 'B' | 'C';

/** Core grade record. */
export interface Nota {
  id: string;
  estudianteId: string;
  cursoId: string;
  docenteId: string;
  nota: Calificacion;
  periodo: PeriodoBimestre;
  fecha: string;
}
