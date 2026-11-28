import { ApplicationConfig, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeEsPe from '@angular/common/locales/es-PE';
import { routes } from './app.routes';
import { API_URL } from './core/api-url';
import { authInterceptor } from './core/auth.interceptor';

registerLocaleData(localeEsPe);

export function crearAppConfig(apiUrl: string): ApplicationConfig {
  return {
    providers: [
      provideZoneChangeDetection({ eventCoalescing: true }),
      provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
      provideHttpClient(withInterceptors([authInterceptor])),
      { provide: API_URL, useValue: apiUrl },
      { provide: LOCALE_ID, useValue: 'es-PE' },
    ],
  };
}
