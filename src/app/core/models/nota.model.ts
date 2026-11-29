/**
 * Re-exports from the neutral shared layer.
 * Core services import from here; the types themselves live in
 * shared/interfaces/nota-types.ts to avoid a shared → core dependency.
 */
export type {
  EstadoNota,
  EstadoSiagie,
  PeriodoBimestre as Periodo,
  Calificacion,
  Nota
} from '../../shared/interfaces/nota-types';
