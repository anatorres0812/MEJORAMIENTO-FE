import {
  TipoDocumento,
  EstadoRegistro,
  NivelEducativo
} from '../../../shared/interfaces';

export interface Estudiante {
  id: number;
  codigo?: string;

  // Datos personales
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  genero: 'M' | 'F';

  // Datos del apoderado devueltos por el backend
  nombreApoderado: string;
  nombresApoderado?: string;
  apellidosApoderado?: string;
  tipoDocumentoApoderado?: TipoDocumento;
  numeroDocumentoApoderado?: string;
  emailApoderado?: string;
  telefonoApoderado: string;
  relacionApoderado: string;

  // Asignación académica
  nivelEducativo?: NivelEducativo;
  gradoId?: number | null;
  seccionId?: number | null;
  gradoNombre?: string;
  seccionNombre?: string;

  estado: EstadoRegistro;
}

export interface EstudianteForm {
  codigoEstudiante?: string;

  // Datos personales
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  genero: 'M' | 'F';

  // Datos del apoderado enviados al backend
  tipoDocumentoApoderado: TipoDocumento;
  numeroDocumentoApoderado: string;
  nombresApoderado: string;
  apellidosApoderado: string;
  emailApoderado?: string;
  telefonoApoderado: string;
  relacionApoderado: string;

  // Asignación académica opcional
  nivelEducativo?: NivelEducativo | null;
  gradoId?: number | null;
  seccionId?: number | null;
}
