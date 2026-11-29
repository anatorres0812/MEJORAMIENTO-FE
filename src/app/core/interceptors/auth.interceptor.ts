import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

interface ErrorPayload {
  message?: unknown;
  error?: unknown;
  detail?: unknown;
  title?: unknown;
  errors?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function extractErrorMessage(body: unknown): string | null {
  if (typeof body === 'string' && body.trim()) {
    return body.trim().slice(0, 500);
  }
  if (!isRecord(body)) return null;

  const payload = body as ErrorPayload;
  for (const value of [payload.message, payload.detail, payload.error, payload.title]) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim().slice(0, 500);
    }
  }

  if (Array.isArray(payload.errors)) {
    const messages = payload.errors
      .map(item => {
        if (typeof item === 'string') return item;
        if (isRecord(item) && typeof item['message'] === 'string') {
          return item['message'];
        }
        return '';
      })
      .filter((message): message is string => typeof message === 'string' && !!message.trim());

    if (messages.length) return messages.join(' | ').slice(0, 500);
  }
  return null;
}

function isLoginRequest(url: string): boolean {
  return /\/usuarios\/login(?:\?|$)/i.test(url);
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.getToken();

  const authenticatedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      let message: string;
      if (error.status === 0) {
        message = 'No se pudo conectar al servidor. Verifica que el backend esté disponible.';
      } else if (error.status === 401) {
        message = 'La sesión expiró o las credenciales son incorrectas.';
        // A failed login is not an expired authenticated session.
        if (token && !isLoginRequest(request.url)) auth.logout();
      } else if (error.status === 403) {
        message = extractErrorMessage(error.error) ??
          'No tienes permisos para realizar esta operación.';
      } else {
        message = extractErrorMessage(error.error) ??
          `Error ${error.status}: ${error.statusText || 'Error desconocido'}`;
      }

      console.error(`[HTTP ${error.status}] ${request.method} ${request.url}`, {
        message,
        serverResponse: error.error
      });

      // Keep the original HTTP error available to callers for status-aware handling.
      const enrichedError = new Error(message, { cause: error });
      return throwError(() => enrichedError);
    })
  );
};
