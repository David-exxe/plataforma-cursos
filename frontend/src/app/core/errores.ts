import { HttpErrorResponse } from '@angular/common/http';

/** Convierte cualquier error HTTP en un mensaje entendible para el usuario. */
export function mensajeError(err: unknown, porDefecto = 'Ocurrio un error inesperado. Intenta nuevamente.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'No se pudo conectar con el servidor. Si esta en Render puede estar despertando (~1 min), o tu IP pudo ser bloqueada por seguridad.';
    }
    const body = err.error as unknown;
    if (body && typeof body === 'object') {
      const b = body as { error?: unknown; detalle?: unknown };
      if (b.detalle && typeof b.detalle === 'object') {
        const campos = Object.entries(b.detalle as Record<string, string>).map(([k, v]) => `${k}: ${v}`);
        if (campos.length) return `${typeof b.error === 'string' ? b.error : 'Datos invalidos'} (${campos.join(', ')})`;
      }
      if (typeof b.error === 'string' && b.error.trim()) return b.error;
    }
    if (err.status === 401) return 'Tu sesion no es valida. Vuelve a ingresar.';
    if (err.status === 403) return 'No tienes permiso para realizar esta accion.';
    if (err.status === 404) return 'No se encontro lo que buscabas.';
    if (err.status === 429) return 'Demasiadas peticiones. Espera un momento.';
    if (err.status >= 500) return 'El servicio no esta disponible en este momento. El resto de la plataforma sigue funcionando.';
  }
  return porDefecto;
}

/** true si el error significa que el microservicio esta caido (y no un error de negocio). */
export function servicioCaido(err: unknown): boolean {
  return err instanceof HttpErrorResponse && (err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504);
}
