export type Rol =
  | 'ADMINISTRADOR'
  | 'PROFESOR'
  | 'ESTUDIANTE';

export const ROL = {
  ADMINISTRADOR: 'ADMINISTRADOR' as const,
  PROFESOR: 'PROFESOR' as const,
  ESTUDIANTE: 'ESTUDIANTE' as const
} satisfies Record<string, Rol>;

export interface Usuario {
  id: number;
  username: string;
  nombre: string;
  apellido: string;
  correo: string;
  rol: Rol;
  activo: boolean;
  token?: string;

  referenciaId?: number | string;
  nombreCompleto?: string;
  usuario?: string;

  // Nivel educativo del estudiante
  nivelEducativo?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
  role: Rol;
  educationLevel?: string;
}

export interface LoginResponse {
  token: string;
  usuario: Usuario;
}

export type RolUsuario = Rol;