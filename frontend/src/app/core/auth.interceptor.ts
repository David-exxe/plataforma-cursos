import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_URL } from './api-url';
import { AuthService } from './auth.service';

/** Agrega "Authorization: Bearer <jwt>" a las llamadas al gateway y cierra sesion si el token ya no sirve. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const api = inject(API_URL);
  const token = req.url.startsWith(api) ? auth.token : null;
  const peticion = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(peticion).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && token) {
        auth.sesionExpirada();
      }
      return throwError(() => err);
    }),
  );
};
