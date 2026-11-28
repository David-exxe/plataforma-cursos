import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_URL } from './api-url';
import { LoginResponse, RegistroRequest, Usuario } from './models';

const CLAVE_TOKEN = 'academia.token';
const CLAVE_USUARIO = 'academia.usuario';

function leer(clave: string): string | null {
  try { return localStorage.getItem(clave); } catch { return null; }
}
function escribir(clave: string, valor: string | null): void {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch { /* almacenamiento no disponible: la sesion dura solo en memoria */ }
}

/** Lee el "exp" del JWT (sin validar la firma: eso lo hace el backend). */
function expirado(token: string): boolean {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const datos = JSON.parse(atob(payload)) as { exp?: number };
    return !datos.exp || datos.exp * 1000 < Date.now() + 10_000;
  } catch {
    return true;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);
  private readonly router = inject(Router);

  private tokenMemoria: string | null = leer(CLAVE_TOKEN);
  private readonly _usuario = signal<Usuario | null>(this.usuarioGuardado());

  readonly usuario = this._usuario.asReadonly();
  readonly logueado = computed(() => this._usuario() !== null);
  readonly esAdmin = computed(() => this._usuario()?.rol === 'ADMIN');

  /** Token vigente o null (si expiro, limpia la sesion). */
  get token(): string | null {
    if (!this.tokenMemoria) return null;
    if (expirado(this.tokenMemoria)) {
      this.limpiar();
      return null;
    }
    return this.tokenMemoria;
  }

  registrar(datos: RegistroRequest): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.api}/api/auth/registro`, datos);
  }

  /** Paso 1. Si el usuario tiene 2FA, la respuesta trae requiere2fa=true y un tokenTemporal. */
  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.api}/api/auth/login`, { email, password })
      .pipe(tap((r) => { if (!r.requiere2fa) this.guardar(r); }));
  }

  /** Paso 2 (solo con 2FA): codigo de 6 digitos de la app autenticadora. */
  verificar2fa(tokenTemporal: string, codigo: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.api}/api/auth/2fa/verificar`, { tokenTemporal, codigo })
      .pipe(tap((r) => this.guardar(r)));
  }

  refrescarPerfil(): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.api}/api/auth/me`).pipe(tap((u) => this.actualizarUsuario(u)));
  }

  actualizarUsuario(u: Usuario): void {
    this._usuario.set(u);
    escribir(CLAVE_USUARIO, JSON.stringify(u));
  }

  logout(): void {
    this.limpiar();
    this.router.navigate(['/']);
  }

  /** Lo llama el interceptor cuando el backend responde 401 con un token puesto. */
  sesionExpirada(): void {
    this.limpiar();
    this.router.navigate(['/login'], { queryParams: { expirada: 1 } });
  }

  private guardar(r: LoginResponse): void {
    if (!r.accessToken || !r.usuario) return;
    this.tokenMemoria = r.accessToken;
    escribir(CLAVE_TOKEN, r.accessToken);
    this.actualizarUsuario(r.usuario);
  }

  private limpiar(): void {
    this.tokenMemoria = null;
    escribir(CLAVE_TOKEN, null);
    escribir(CLAVE_USUARIO, null);
    this._usuario.set(null);
  }

  private usuarioGuardado(): Usuario | null {
    if (!this.tokenMemoria || expirado(this.tokenMemoria)) return null;
    try {
      const u = leer(CLAVE_USUARIO);
      return u ? (JSON.parse(u) as Usuario) : null;
    } catch {
      return null;
    }
  }
}
