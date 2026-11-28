import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from './api-url';
import {
  Comprobante, Configurar2fa, Curso, CursoRequest, EstadoSistema, Inscripcion, IpBloqueada,
  MensajeChat, Notificacion, Pago, Usuario,
} from './models';

function filtro(estado?: string | null): HttpParams {
  return estado ? new HttpParams().set('estado', estado) : new HttpParams();
}

/** matricula-service: cuentas, 2FA, cursos e inscripciones. */
@Injectable({ providedIn: 'root' })
export class MatriculaApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  cursos(): Observable<Curso[]> { return this.http.get<Curso[]>(`${this.api}/api/cursos`); }
  curso(id: number | string): Observable<Curso> { return this.http.get<Curso>(`${this.api}/api/cursos/${id}`); }

  inscribir(cursoId: number): Observable<Inscripcion> {
    return this.http.post<Inscripcion>(`${this.api}/api/inscripciones`, { cursoId });
  }
  misInscripciones(): Observable<Inscripcion[]> { return this.http.get<Inscripcion[]>(`${this.api}/api/inscripciones/mias`); }
  inscripcion(id: number | string): Observable<Inscripcion> { return this.http.get<Inscripcion>(`${this.api}/api/inscripciones/${id}`); }
  regenerarLink(id: number): Observable<Inscripcion> {
    return this.http.post<Inscripcion>(`${this.api}/api/inscripciones/${id}/link-pago`, {});
  }
  cancelar(id: number): Observable<Inscripcion> {
    return this.http.post<Inscripcion>(`${this.api}/api/inscripciones/${id}/cancelar`, {});
  }

  configurar2fa(): Observable<Configurar2fa> { return this.http.post<Configurar2fa>(`${this.api}/api/auth/2fa/configurar`, {}); }
  activar2fa(codigo: string): Observable<Usuario> { return this.http.post<Usuario>(`${this.api}/api/auth/2fa/activar`, { codigo }); }
  desactivar2fa(codigo: string): Observable<Usuario> { return this.http.post<Usuario>(`${this.api}/api/auth/2fa/desactivar`, { codigo }); }

  // ----- admin -----
  cursosAdmin(): Observable<Curso[]> { return this.http.get<Curso[]>(`${this.api}/api/admin/cursos`); }
  crearCurso(c: CursoRequest): Observable<Curso> { return this.http.post<Curso>(`${this.api}/api/admin/cursos`, c); }
  actualizarCurso(id: number, c: CursoRequest): Observable<Curso> { return this.http.put<Curso>(`${this.api}/api/admin/cursos/${id}`, c); }
  inscripcionesAdmin(estado?: string | null): Observable<Inscripcion[]> {
    return this.http.get<Inscripcion[]>(`${this.api}/api/admin/inscripciones`, { params: filtro(estado) });
  }
  ejecutarRecordatorios(): Observable<{ recordatoriosGenerados: number }> {
    return this.http.post<{ recordatoriosGenerados: number }>(`${this.api}/api/admin/recordatorios/ejecutar`, {});
  }
}

/** pagos-service: Mercado Pago. */
@Injectable({ providedIn: 'root' })
export class PagosApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  estado(inscripcionId: number | string): Observable<Pago> {
    return this.http.get<Pago>(`${this.api}/api/pagos/inscripcion/${inscripcionId}`);
  }
  /** Solo con MP_MODO=mock: simula la respuesta de Mercado Pago. */
  simular(inscripcionId: number | string, resultado: 'approved' | 'rejected'): Observable<Pago> {
    return this.http.post<Pago>(`${this.api}/api/pagos/simulacion/${inscripcionId}`, {}, { params: new HttpParams().set('resultado', resultado) });
  }
  admin(estado?: string | null): Observable<Pago[]> {
    return this.http.get<Pago[]>(`${this.api}/api/admin/pagos`, { params: filtro(estado) });
  }
}

/** comprobantes-service: PDF y correo. */
@Injectable({ providedIn: 'root' })
export class ComprobantesApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  mios(): Observable<Comprobante[]> { return this.http.get<Comprobante[]>(`${this.api}/api/comprobantes/mios`); }
  pdf(id: number): Observable<Blob> { return this.http.get(`${this.api}/api/comprobantes/${id}/pdf`, { responseType: 'blob' }); }
  admin(estado?: string | null): Observable<Comprobante[]> {
    return this.http.get<Comprobante[]>(`${this.api}/api/admin/comprobantes`, { params: filtro(estado) });
  }
  reenviar(id: number): Observable<{ reenviado: boolean; comprobante: Comprobante }> {
    return this.http.post<{ reenviado: boolean; comprobante: Comprobante }>(`${this.api}/api/admin/comprobantes/${id}/reenviar`, {});
  }
}

/** notificaciones-service: WhatsApp y chatbot. */
@Injectable({ providedIn: 'root' })
export class NotificacionesApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  enviarAlBot(texto: string): Observable<MensajeChat> { return this.http.post<MensajeChat>(`${this.api}/api/bot/mensaje`, { texto }); }
  historialBot(): Observable<MensajeChat[]> { return this.http.get<MensajeChat[]>(`${this.api}/api/bot/historial`); }
  admin(estado?: string | null): Observable<Notificacion[]> {
    return this.http.get<Notificacion[]>(`${this.api}/api/admin/notificaciones`, { params: filtro(estado) });
  }
  reintentar(id: number): Observable<void> { return this.http.post<void>(`${this.api}/api/admin/notificaciones/${id}/reintentar`, {}); }
}

/** api-gateway: estado del sistema y bloqueo de IPs. */
@Injectable({ providedIn: 'root' })
export class SistemaApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  estado(): Observable<EstadoSistema> { return this.http.get<EstadoSistema>(`${this.api}/api/estado`); }
  miIp(): Observable<{ ip: string; bloqueada: boolean }> { return this.http.get<{ ip: string; bloqueada: boolean }>(`${this.api}/api/mi-ip`); }
  ips(): Observable<IpBloqueada[]> {
    return this.http.get<Record<string, { hasta: string; motivo: string }>>(`${this.api}/gateway/admin/ips`)
      .pipe(map((m) => Object.entries(m).map(([ip, v]) => ({ ip, hasta: v.hasta, motivo: v.motivo }))));
  }
  bloquear(ip: string, minutos: number, motivo: string): Observable<void> {
    return this.http.post<void>(`${this.api}/gateway/admin/ips`, { ip, minutos, motivo });
  }
  desbloquear(ip: string): Observable<void> { return this.http.delete<void>(`${this.api}/gateway/admin/ips/${encodeURIComponent(ip)}`); }
}
