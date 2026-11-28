import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { crearAppConfig } from './app/app.config';

/**
 * Antes de arrancar Angular se lee config.json (URL del API Gateway).
 * Asi el mismo build sirve para local, Docker y Render sin recompilar.
 */
fetch('config.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}))
  .then((cfg: { apiUrl?: string }) => {
    const apiUrl = (cfg.apiUrl || 'http://localhost:8080').replace(/\/+$/, '');
    return bootstrapApplication(App, crearAppConfig(apiUrl));
  })
  .catch((err) => console.error(err));
