import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError, mensajeDe } from '../../core/http/api-error';
import { LoginResponse, Metodo2fa } from '../../core/models';
import { rutaInternaSegura } from '../../core/util/texto';
import { AuthLayoutComponent } from '../../shared/auth-layout.component';
import { CodigoComponent } from '../../shared/codigo.component';
import { errorDeCampo } from '../../shared/forms';
import { IconComponent } from '../../shared/icon.component';

/**
 * Login en dos pasos cuando el usuario tiene 2FA:
 *  1) POST /api/auth/login            → { requiere2fa, tokenTemporal (5 min), metodo2fa, destino }
 *  2) POST /api/auth/2fa/verificar    → JWT real
 * metodo2fa = APP    → el código sale de Google/Microsoft Authenticator.
 * metodo2fa = CORREO → el backend ya envió un código al correo; se puede reenviar (POST /2fa/reenviar) cada 60 s.
 */
/** Segundos entre reenvíos del código por correo (igual que CodigoCorreoService.SEGUNDOS_REENVIO). */
const ESPERA_REENVIO = 60;

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent, IconComponent, CodigoComponent],
  template: `
    <app-auth-layout
      [titulo]="paso() === 'credenciales' ? 'Ingresa a tu cuenta' : 'Verificación en dos pasos'"
      [subtitulo]="paso() === 'credenciales' ? 'Usa el correo con el que te registraste.' : ''">

      <ol class="login-pasos" aria-label="Progreso del ingreso">
        <li [class.activo]="paso() === 'credenciales'" [class.hecho]="paso() === 'codigo'">
          <span class="login-paso-num">@if (paso() === 'codigo') { <app-icon name="check" [size]="14" /> } @else { 1 }</span> Contraseña
        </li>
        <li [class.activo]="paso() === 'codigo'"><span class="login-paso-num">2</span> Código</li>
      </ol>

      @if (auth.sesionExpirada() && paso() === 'credenciales') {
        <div class="alert alert-info" role="status"><app-icon name="info" [size]="18" /><div>Tu sesión expiró. Ingresa de nuevo para continuar.</div></div>
      }
      @if (error()) {
        <div class="alert alert-bad" role="alert"><app-icon name="alert-circle" [size]="18" /><div>{{ error() }}</div></div>
      }

      @if (paso() === 'credenciales') {
        <form [formGroup]="form" (ngSubmit)="enviar()" novalidate class="stack">
          <div class="field">
            <label for="email">Correo electrónico</label>
            <input id="email" type="email" formControlName="email" autocomplete="email" inputmode="email"
                   [class.invalid]="!!err('email')" [attr.aria-invalid]="!!err('email')" />
            @if (err('email'); as m) { <span class="error-msg">{{ m }}</span> }
          </div>

          <div class="field">
            <label for="password">Contraseña</label>
            <div class="input-icon">
              <input id="password" [type]="verClave() ? 'text' : 'password'" formControlName="password" autocomplete="current-password"
                     [class.invalid]="!!err('password')" [attr.aria-invalid]="!!err('password')" />
              <button type="button" class="btn-icon" (click)="verClave.set(!verClave())"
                      [attr.aria-label]="verClave() ? 'Ocultar contraseña' : 'Mostrar contraseña'">
                <app-icon [name]="verClave() ? 'eye-off' : 'eye'" [size]="18" />
              </button>
            </div>
            @if (err('password'); as m) { <span class="error-msg">{{ m }}</span> }
            @if (mayusculas()) {
              <span class="hint aviso-mayus"><app-icon name="alert-triangle" [size]="14" /> Bloq Mayús está activado</span>
            }
          </div>

          <button type="submit" class="btn btn-brand btn-block" [disabled]="enviando()">
            @if (enviando()) { <span class="spinner"></span> } Ingresar
          </button>
        </form>
        <p class="auth-alt">¿Aún no tienes cuenta? <a routerLink="/registro" queryParamsHandling="preserve">Crear cuenta</a></p>
      } @else {
        <div class="stack">
          <div class="metodo-2fa" [class.metodo-correo]="metodo() === 'CORREO'">
            <span class="metodo-2fa-icono"><app-icon [name]="metodo() === 'CORREO' ? 'mail' : 'smartphone'" [size]="22" /></span>
            @if (metodo() === 'CORREO') {
              <div>
                <strong>Revisa tu correo</strong>
                <p>Enviamos un código de 6 dígitos a <span class="destino">{{ destino() }}</span>. Si no lo ves, busca en Spam o Promociones.</p>
              </div>
            } @else {
              <div>
                <strong>Abre tu app autenticadora</strong>
                <p>Google Authenticator o Microsoft Authenticator, en la cuenta <em>Academia Cursos</em>. El código cambia cada 30 segundos.</p>
              </div>
            }
          </div>

          <div class="field">
            <span class="label">Código de verificación</span>
            <app-codigo [(valor)]="codigo" [autoenfocar]="true" [deshabilitado]="enviando()" (completo)="verificar($event)" />
            <span class="hint">Tienes <strong class="num">{{ tiempo() }}</strong> para ingresarlo.</span>
          </div>

          @if (aviso()) {
            <div class="alert alert-ok" role="status"><app-icon name="check-circle" [size]="18" /><div>{{ aviso() }}</div></div>
          }
          @if (fallos2fa() >= 3) {
            <div class="alert alert-warn" role="status">
              <app-icon name="alert-triangle" [size]="18" />
              <div>Varios códigos incorrectos. Tras 5 intentos fallidos tu cuenta se bloquea 15 minutos.</div>
            </div>
          }
          <button type="button" class="btn btn-brand btn-block" [disabled]="enviando() || codigo().length !== 6" (click)="verificar(codigo())">
            @if (enviando()) { <span class="spinner"></span> } Verificar y entrar
          </button>
          @if (metodo() === 'CORREO') {
            <button type="button" class="btn btn-ghost btn-block" [disabled]="reenviando() || esperaReenvio() > 0" (click)="reenviar()">
              @if (reenviando()) { <span class="spinner"></span> } @else { <app-icon name="refresh" [size]="16" /> }
              @if (esperaReenvio() > 0) { Reenviar código en {{ esperaReenvio() }} s } @else { Reenviar código }
            </button>
          }
          <button type="button" class="btn-link" (click)="volver()"><app-icon name="arrow-left" [size]="14" /> Usar otra cuenta</button>
        </div>
      }
    </app-auth-layout>
  `,
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required]],
  });

  protected readonly paso = signal<'credenciales' | 'codigo'>('credenciales');
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly verClave = signal(false);
  protected readonly codigo = signal('');
  protected readonly fallos2fa = signal(0);
  protected readonly metodo = signal<Metodo2fa>('APP');
  protected readonly destino = signal('');
  protected readonly aviso = signal<string | null>(null);
  protected readonly reenviando = signal(false);
  protected readonly esperaReenvio = signal(0);
  protected readonly mayusculas = signal(false);
  private readonly segundos = signal(0);
  protected readonly tiempo = computed(() => {
    const s = Math.max(0, this.segundos());
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  private tokenTemporal = '';
  private reloj: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.detenerReloj());
  }

  /** Aviso de Bloq Mayús en el campo contraseña (error muy común al escribir la clave). */
  @HostListener('keyup', ['$event'])
  @HostListener('keydown', ['$event'])
  protected revisarMayusculas(e: KeyboardEvent): void {
    if (typeof e.getModifierState === 'function') this.mayusculas.set(e.getModifierState('CapsLock'));
  }

  protected err(campo: string): string | null {
    return errorDeCampo(this.form, campo);
  }

  protected enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    this.auth.login({ email: v.email.trim(), password: v.password }).subscribe({
      next: (r) => {
        this.enviando.set(false);
        if (r.requiere2fa && r.tokenTemporal) this.pedirCodigo(r);
        else this.entrar();
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.error.set(mensajeDe(e));
      },
    });
  }

  protected verificar(codigo: string): void {
    if (codigo.length !== 6 || this.enviando()) return;
    this.enviando.set(true);
    this.error.set(null);
    this.auth.verificar2fa(this.tokenTemporal, codigo).subscribe({
      next: () => {
        this.detenerReloj();
        this.entrar();
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.codigo.set('');
        this.fallos2fa.update((n) => n + 1);
        const msg = mensajeDe(e);
        // El token temporal dura 5 min: si venció hay que empezar de nuevo
        if (e instanceof ApiError && e.estado === 401 && msg.includes('venció')) this.volver(msg);
        else this.error.set(msg);
      },
    });
  }

  /** Solo con código por correo: pide otro código (el backend obliga a esperar 60 s entre envíos). */
  protected reenviar(): void {
    if (this.reenviando() || this.esperaReenvio() > 0) return;
    this.reenviando.set(true);
    this.error.set(null);
    this.aviso.set(null);
    this.auth.reenviar2fa(this.tokenTemporal).subscribe({
      next: (r) => {
        this.reenviando.set(false);
        if (r.tokenTemporal) this.tokenTemporal = r.tokenTemporal;
        this.segundos.set(r.expiraEnSegundos);
        this.esperaReenvio.set(ESPERA_REENVIO);
        this.codigo.set('');
        this.fallos2fa.set(0);
        this.aviso.set(`Te enviamos un código nuevo a ${r.destino ?? this.destino()}. El anterior ya no sirve.`);
      },
      error: (e: unknown) => {
        this.reenviando.set(false);
        const msg = mensajeDe(e);
        const espera = /Espera (\d+) segundos/.exec(msg);
        if (espera) this.esperaReenvio.set(Number(espera[1]));
        if (e instanceof ApiError && e.estado === 401) this.volver(msg);
        else this.error.set(msg);
      },
    });
  }

  protected volver(mensaje?: string): void {
    this.detenerReloj();
    this.paso.set('credenciales');
    this.codigo.set('');
    this.tokenTemporal = '';
    this.fallos2fa.set(0);
    this.aviso.set(null);
    this.esperaReenvio.set(0);
    this.error.set(mensaje ?? null);
  }

  private pedirCodigo(r: LoginResponse): void {
    this.tokenTemporal = r.tokenTemporal ?? '';
    this.metodo.set(r.metodo2fa === 'CORREO' ? 'CORREO' : 'APP');
    this.destino.set(r.destino ?? 'tu correo');
    this.codigo.set('');
    this.fallos2fa.set(0);
    this.aviso.set(null);
    this.segundos.set(r.expiraEnSegundos);
    this.esperaReenvio.set(this.metodo() === 'CORREO' ? ESPERA_REENVIO : 0);
    this.paso.set('codigo');
    this.detenerReloj();
    this.reloj = setInterval(() => {
      this.segundos.update((s) => s - 1);
      this.esperaReenvio.update((s) => Math.max(0, s - 1));
      if (this.segundos() <= 0) this.volver('El tiempo para ingresar el código venció. Inicia sesión de nuevo.');
    }, 1000);
  }

  private detenerReloj(): void {
    if (this.reloj) clearInterval(this.reloj);
    this.reloj = null;
  }

  private entrar(): void {
    const destino = rutaInternaSegura(this.route.snapshot.queryParamMap.get('returnUrl'));
    void this.router.navigateByUrl(destino ?? (this.auth.esPersonal() ? this.auth.inicioPanel() : '/cursos'));
  }
}
