import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  map,
  tap,
  throwError
} from 'rxjs';

import { Usuario, LoginRequest, Rol } from '../models';
import { environment } from '../../environments/environment';

const TOKEN_KEY = 'ga_token';
const USER_KEY = 'ga_user';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRole(value: unknown): value is Rol {
  return value === 'ADMINISTRADOR' ||
    value === 'PROFESOR' ||
    value === 'ESTUDIANTE';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/usuarios`;

  readonly usuarioActual = signal<Usuario | null>(this.loadStoredUser());
  readonly cargando = signal(false);

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router
  ) {}

  login(request: LoginRequest): Observable<Usuario> {
    this.cargando.set(true);

    return this.http.post<unknown>(`${this.apiUrl}/login`, request).pipe(
      map(response => this.normalizeLogin(response)),
      tap(user => {
        this.persistSession(user);
        if (user.rol === 'ADMINISTRADOR') {
          this.sincronizarUsuarios().subscribe({
            error: error => console.error('No se pudieron sincronizar los usuarios.', error)
          });
        }
      }),
      catchError((error: unknown) => {
        const message = error instanceof HttpErrorResponse
          ? error.status === 401
            ? 'Usuario o contraseña incorrectos.'
            : error.status === 0
              ? 'No se pudo conectar al servidor.'
              : `Error del servidor (${error.status}).`
          : error instanceof Error
            ? error.message
            : 'Error desconocido al iniciar sesión.';

        return throwError(() => new Error(message, { cause: error }));
      }),
      finalize(() => this.cargando.set(false))
    );
  }

  /**
   * Local demo authentication only. Demo credentials are not a substitute
   * for backend authentication and must never be used in production.
   */
  iniciarSesionDemo(user: Usuario): void {
    this.persistSession({ ...user, token: 'demo-token' });
  }

  private normalizeLogin(response: unknown): Usuario & { token: string } {
    if (!isRecord(response)) {
      throw new Error('La respuesta del servidor no es válida.');
    }

    const nestedUser = response['usuario'];
    const userData = isRecord(nestedUser) ? nestedUser : response;
    const token = response['token'];

    if (typeof token !== 'string' || token.trim().length === 0) {
      throw new Error('El servidor no devolvió un token válido.');
    }

    const role = userData['rol'] ?? userData['role'];
    if (!isRole(role)) {
      throw new Error('La respuesta no incluye un rol válido.');
    }

    const idValue = userData['id'];
    const parsedId = typeof idValue === 'number' ? idValue : Number(idValue);
    const id = Number.isFinite(parsedId) ? parsedId : 0;

    return {
      id,
      username: String(userData['username'] ?? userData['usuario'] ?? ''),
      nombre: String(userData['nombre'] ?? userData['firstName'] ?? ''),
      apellido: String(userData['apellido'] ?? userData['lastName'] ?? ''),
      correo: String(userData['correo'] ?? userData['email'] ?? ''),
      activo: userData['activo'] !== false && userData['active'] !== false,
      rol: role,
      token,
      ...(typeof userData['referenciaId'] === 'string'
        ? { referenciaId: userData['referenciaId'] }
        : {}),
      ...(typeof userData['nombreCompleto'] === 'string'
        ? { nombreCompleto: userData['nombreCompleto'] }
        : {})
    };
  }

  private persistSession(user: Usuario): void {
    const token = user.token?.trim();
    if (!token) throw new Error('No se puede guardar una sesión sin token.');

    this.writeStorage(TOKEN_KEY, token);
    this.writeStorage(USER_KEY, JSON.stringify(user));
    this.usuarioActual.set(user);
  }

  sincronizarUsuarios(): Observable<unknown> {
    return this.http.post<unknown>(`${this.apiUrl}/sincronizar`, {});
  }

  logout(): void {
    this.removeStorage(TOKEN_KEY);
    this.removeStorage(USER_KEY);
    this.usuarioActual.set(null);
    void this.router.navigate(['/auth/login']);
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    const user = this.usuarioActual();

    return !!token && !!user && user.activo !== false && isRole(user.rol);
  }

  estaAutenticado(): boolean {
    return this.isAuthenticated();
  }

  usuario(): Usuario | null {
    return this.usuarioActual();
  }

  getRol(): Rol | null {
    return this.usuarioActual()?.rol ?? null;
  }

  getToken(): string | null {
    return this.readStorage(TOKEN_KEY);
  }

  tieneRol(role: Rol): boolean {
    return this.usuarioActual()?.rol === role;
  }

  esAdmin(): boolean {
    return this.tieneRol('ADMINISTRADOR');
  }

  esProfesor(): boolean {
    return this.tieneRol('PROFESOR');
  }

  esEstudiante(): boolean {
    return this.tieneRol('ESTUDIANTE');
  }

  actualizarUsuarioSesion(changes: Partial<Usuario>): void {
    const current = this.usuarioActual();
    if (!current) return;

    const updated: Usuario = { ...current, ...changes };
    this.usuarioActual.set(updated);
    this.writeStorage(USER_KEY, JSON.stringify(updated));

    if (updated.token) this.writeStorage(TOKEN_KEY, updated.token);
  }

  private loadStoredUser(): Usuario | null {
    const rawUser = this.readStorage(USER_KEY);
    const token = this.readStorage(TOKEN_KEY);
    if (!rawUser || !token) {
      this.removeStorage(USER_KEY);
      this.removeStorage(TOKEN_KEY);
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(rawUser);
      if (!isRecord(parsed) || !isRole(parsed['rol']) || parsed['activo'] === false) {
        throw new Error('Stored session is invalid.');
      }
      return { ...parsed, token } as unknown as Usuario;
    } catch {
      this.removeStorage(USER_KEY);
      this.removeStorage(TOKEN_KEY);
      return null;
    }
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch (error) {
      console.error(`Unable to persist ${key}.`, error);
    }
  }

  private removeStorage(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch (error) {
      console.error(`Unable to clear ${key}.`, error);
    }
  }
}
