/**
 * Pruebas de integración del servicio de autenticación.
 *
 * Flujo principal cubierto (Hallazgo: Verificar al menos un flujo principal):
 *   – Login exitoso: el servicio emite un Usuario tipado con token, almacena
 *     el token en localStorage y actualiza la señal usuarioActual.
 *
 * Caso de error relevante (Hallazgo: Cubrir un caso de error relevante):
 *   – Login con credenciales incorrectas (HTTP 401): el observable lanza un
 *     Error con el mensaje esperado en español.
 *   – Respuesta sin token: el observable lanza el mensaje de protocolo.
 */
import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

describe('AuthService', () => {
  let svc: AuthService;
  let http: HttpTestingController;
  const LOGIN_URL = `${environment.apiUrl}/usuarios/login`;

  const USUARIO_RESPONSE = {
    token: 'fake-jwt-token',
    usuario: {
      id: 1,
      username: 'admin',
      nombre: 'Admin',
      apellido: 'Sistema',
      correo: 'admin@colegio.edu.pe',
      rol: 'ADMINISTRADOR',
      activo: true
    }
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule]
    });
    svc = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  // ─────────────────────────────────────────────────────────────────
  // Flujo principal — login exitoso
  // ─────────────────────────────────────────────────────────────────

  it('login exitoso: emite Usuario tipado y persiste token', (done) => {
    svc.login({ username: 'admin', password: 'test-password-ok', role: 'ADMINISTRADOR' }).subscribe({
      next: usuario => {
        // Verifica que el modelo devuelto tiene los campos requeridos
        expect(usuario.token).toBe('fake-jwt-token');
        expect(usuario.rol).toBe('ADMINISTRADOR');
        expect(usuario.nombre).toBe('Admin');

        // Verifica que la señal reactiva se actualizó
        expect(svc.usuarioActual()?.username).toBe('admin');

        // Verifica que el token se guardó en localStorage
        expect(localStorage.getItem('ga_token')).toBe('fake-jwt-token');

        done();
      },
      error: done.fail
    });

    const req = http.expectOne(LOGIN_URL);
    expect(req.request.method).toBe('POST');
    req.flush(USUARIO_RESPONSE);
    // El login de ADMINISTRADOR dispara sincronizarUsuarios() como efecto secundario
    http.expectOne(`${environment.apiUrl}/usuarios/sincronizar`).flush({});
  });

  it('login exitoso: svc.isAuthenticated() devuelve true tras login', (done) => {
    svc.login({ username: 'admin', password: 'test-password-ok', role: 'ADMINISTRADOR' }).subscribe({
      next: () => {
        expect(svc.isAuthenticated()).toBeTrue();
        done();
      },
      error: done.fail
    });

    http.expectOne(LOGIN_URL).flush(USUARIO_RESPONSE);
    http.expectOne(`${environment.apiUrl}/usuarios/sincronizar`).flush({});
  });

  // ─────────────────────────────────────────────────────────────────
  // Caso de error — credenciales incorrectas (HTTP 401)
  // ─────────────────────────────────────────────────────────────────

  it('login con 401 emite error con mensaje en español', (done) => {
    svc.login({ username: 'admin', password: 'wrong', role: 'ADMINISTRADOR' }).subscribe({
      next: () => done.fail('esperaba un error'),
      error: (err: Error) => {
        expect(err.message).toContain('Usuario o contraseña incorrectos');
        // La señal no debe haberse actualizado
        expect(svc.usuarioActual()).toBeNull();
        done();
      }
    });

    http.expectOne(LOGIN_URL).flush(
      { message: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' }
    );
  });

  it('login con error de red (status 0) emite mensaje de conectividad', (done) => {
    svc.login({ username: 'admin', password: 'test-password-ok', role: 'ADMINISTRADOR' }).subscribe({
      next: () => done.fail('esperaba un error'),
      error: (err: Error) => {
        expect(err.message).toContain('No se pudo conectar al servidor');
        done();
      }
    });

    const req = http.expectOne(LOGIN_URL);
    req.error(new ProgressEvent('error'), { status: 0 });
  });

  it('respuesta sin token lanza error de protocolo', (done) => {
    svc.login({ username: 'admin', password: 'test-password-ok', role: 'ADMINISTRADOR' }).subscribe({
      next: () => done.fail('esperaba un error'),
      error: (err: Error) => {
        expect(err.message).toContain('token');
        done();
      }
    });

    // Respuesta válida en estructura pero sin campo token
    http.expectOne(LOGIN_URL).flush({
      usuario: { id: 1, username: 'admin', rol: 'ADMINISTRADOR', activo: true,
                 nombre: 'Admin', apellido: 'S', correo: 'a@a.com' }
      // Sin campo token
    });
  });
});
