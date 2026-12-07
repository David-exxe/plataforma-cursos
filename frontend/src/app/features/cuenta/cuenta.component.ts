import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toDataURL } from 'qrcode';
import { AuthService } from '../../core/auth/auth.service';
import { mensajeDe } from '../../core/http/api-error';
import { Configurar2faResponse, Metodo2fa } from '../../core/models';
import { ToastService } from '../../core/services/toast.service';
import { CodigoComponent } from '../../shared/codigo.component';
import { IconComponent } from '../../shared/icon.component';

type Modo = 'reposo' | 'app-configurando' | 'app-desactivando' | 'correo-activando' | 'correo-desactivando';

/**
 * Perfil + verificación en dos pasos. El usuario elige UNO de dos métodos:
 *  - APP (TOTP):  configurar → QR/clave → activar con un código válido | desactivar con un código válido.
 *  - CORREO:      enviar código al correo → activar | (enviar código) → desactivar.
 */
@Component({
  selector: 'app-cuenta',
  imports: [IconComponent, CodigoComponent],
  template: `
    <section class="container page page-estrecha">
      <header class="page-head"><h1>Mi cuenta</h1></header>

      @if (usuario(); as u) {
        <div class="card card-pad perfil">
          <span class="perfil-avatar" aria-hidden="true">{{ iniciales() }}</span>
          <div class="perfil-texto">
            <h2>{{ u.nombre }}</h2>
            <p class="muted">{{ u.rol === 'ADMIN' ? 'Administrador' : 'Estudiante' }}</p>
          </div>
          <dl class="datos perfil-datos">
            <div><dt>Correo</dt><dd>{{ u.email }}</dd></div>
            <div><dt>Celular (WhatsApp)</dt><dd class="num">{{ u.telefono }}</dd></div>
          </dl>
        </div>

        <div class="card card-pad stack seguridad">
          <div class="row">
            <span class="seguridad-escudo" [class.on]="u.dosFactores"><app-icon name="shield" [size]="22" /></span>
            <div>
              <h2>Verificación en dos pasos</h2>
              <p class="small muted">
                @if (metodo() === 'APP') { Activa con app autenticadora. }
                @else if (metodo() === 'CORREO') { Activa con código por correo. }
                @else { Tu cuenta solo está protegida por la contraseña. }
              </p>
            </div>
            <span class="spacer"></span>
            <span class="badge" [class.badge-ok]="u.dosFactores" [class.badge-neutral]="!u.dosFactores">{{ u.dosFactores ? 'Activada' : 'Desactivada' }}</span>
          </div>
          <p class="muted">Al ingresar te pediremos, además de tu contraseña, un código de 6 dígitos. Así, aunque alguien descubra tu contraseña, no podrá entrar.</p>

          @if (!u.dosFactores && u.rol === 'ADMIN' && modo() === 'reposo') {
            <div class="alert alert-warn"><app-icon name="alert-triangle" [size]="18" /><div>Como administrador, te recomendamos activarla: tu cuenta gestiona pagos y datos de estudiantes.</div></div>
          }
          @if (error()) {
            <div class="alert alert-bad" role="alert"><app-icon name="alert-circle" [size]="18" /><div>{{ error() }}</div></div>
          }

          @switch (modo()) {
            @case ('reposo') {
              <div class="metodos">
                <article class="metodo" [class.en-uso]="metodo() === 'APP'">
                  <div class="metodo-cabeza">
                    <span class="metodo-icono"><app-icon name="smartphone" [size]="20" /></span>
                    <h3>App autenticadora</h3>
                    @if (metodo() === 'APP') { <span class="chip">En uso</span> } @else { <span class="chip chip-sol">Más seguro</span> }
                  </div>
                  <p class="small muted">Google Authenticator o Microsoft Authenticator generan el código sin internet. Funciona aunque no tengas acceso a tu correo.</p>
                  @if (metodo() === 'APP') {
                    <button type="button" class="btn btn-ghost btn-sm" (click)="iniciarDesactivacionApp()">Desactivar</button>
                  } @else {
                    <button type="button" class="btn btn-brand btn-sm" [disabled]="trabajando() || metodo() === 'CORREO'" (click)="iniciarConfiguracionApp()">
                      @if (trabajando() && accion() === 'app') { <span class="spinner"></span> } Usar app
                    </button>
                  }
                </article>

                <article class="metodo" [class.en-uso]="metodo() === 'CORREO'">
                  <div class="metodo-cabeza">
                    <span class="metodo-icono"><app-icon name="mail" [size]="20" /></span>
                    <h3>Código por correo</h3>
                    @if (metodo() === 'CORREO') { <span class="chip">En uso</span> } @else { <span class="chip chip-neutro-txt">Más sencillo</span> }
                  </div>
                  <p class="small muted">Cada vez que ingreses te enviaremos un código a <strong>{{ u.email }}</strong>. No necesitas instalar nada.</p>
                  @if (metodo() === 'CORREO') {
                    <button type="button" class="btn btn-ghost btn-sm" [disabled]="trabajando()" (click)="enviarCodigoCorreo('correo-desactivando')">
                      @if (trabajando() && accion() === 'correo') { <span class="spinner"></span> } Desactivar
                    </button>
                  } @else {
                    <button type="button" class="btn btn-brand btn-sm" [disabled]="trabajando() || metodo() === 'APP'" (click)="enviarCodigoCorreo('correo-activando')">
                      @if (trabajando() && accion() === 'correo') { <span class="spinner"></span> } Usar correo
                    </button>
                  }
                </article>
              </div>
              @if (metodo()) {
                <p class="small muted">Para cambiar de método, desactiva primero el que usas ahora.</p>
              }
            }

            @case ('app-configurando') {
              <ol class="pasos-lista">
                <li><strong>Escanea el código QR</strong> con tu app autenticadora.</li>
              </ol>
              <div class="qr-bloque">
                @if (qr()) { <img class="qr" [src]="qr()" width="200" height="200" alt="Código QR para configurar la verificación en dos pasos" /> }
                <div class="stack">
                  <p class="small muted">¿No puedes escanear? Escribe esta clave en la app (tipo: basada en tiempo):</p>
                  <p class="clave mono">{{ claveFormateada() }}</p>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="copiarClave()">
                    <app-icon [name]="copiado() ? 'check' : 'copy'" [size]="16" /> {{ copiado() ? 'Copiada' : 'Copiar clave' }}
                  </button>
                </div>
              </div>
              <ol class="pasos-lista" start="2">
                <li><strong>Ingresa el código de 6 dígitos</strong> que muestra la app para confirmar que quedó bien configurada.</li>
              </ol>
              <app-codigo [(valor)]="codigo" [autoenfocar]="true" [deshabilitado]="trabajando()" (completo)="activarApp($event)" />
              <div class="row">
                <button type="button" class="btn btn-brand" [disabled]="trabajando() || codigo().length !== 6" (click)="activarApp(codigo())">
                  @if (trabajando()) { <span class="spinner"></span> } Activar
                </button>
                <button type="button" class="btn btn-ghost" (click)="cancelar()">Cancelar</button>
              </div>
            }

            @case ('app-desactivando') {
              <p>Para desactivarla, ingresa un código actual de tu app autenticadora.</p>
              <app-codigo [(valor)]="codigo" [autoenfocar]="true" [deshabilitado]="trabajando()" (completo)="desactivarApp($event)" />
              <div class="row">
                <button type="button" class="btn btn-danger" [disabled]="trabajando() || codigo().length !== 6" (click)="desactivarApp(codigo())">
                  @if (trabajando()) { <span class="spinner"></span> } Desactivar
                </button>
                <button type="button" class="btn btn-ghost" (click)="cancelar()">Cancelar</button>
              </div>
            }

            @case ('correo-activando') {
              <div class="metodo-2fa metodo-correo">
                <span class="metodo-2fa-icono"><app-icon name="mail" [size]="22" /></span>
                <div>
                  <strong>Te enviamos un código</strong>
                  <p>Revisa <span class="destino">{{ destino() }}</span> (también Spam o Promociones) e ingresa los 6 dígitos para activar la verificación.</p>
                </div>
              </div>
              <app-codigo [(valor)]="codigo" [autoenfocar]="true" [deshabilitado]="trabajando()" (completo)="confirmarCorreo($event)" />
              <div class="row">
                <button type="button" class="btn btn-brand" [disabled]="trabajando() || codigo().length !== 6" (click)="confirmarCorreo(codigo())">
                  @if (trabajando()) { <span class="spinner"></span> } Activar
                </button>
                <button type="button" class="btn btn-ghost" [disabled]="trabajando() || espera() > 0" (click)="enviarCodigoCorreo('correo-activando')">
                  @if (espera() > 0) { Reenviar en {{ espera() }} s } @else { Reenviar código }
                </button>
                <button type="button" class="btn-link" (click)="cancelar()">Cancelar</button>
              </div>
            }

            @case ('correo-desactivando') {
              <p>Te enviamos un código a <span class="destino">{{ destino() }}</span>. Ingrésalo para desactivar la verificación por correo.</p>
              <app-codigo [(valor)]="codigo" [autoenfocar]="true" [deshabilitado]="trabajando()" (completo)="confirmarCorreo($event)" />
              <div class="row">
                <button type="button" class="btn btn-danger" [disabled]="trabajando() || codigo().length !== 6" (click)="confirmarCorreo(codigo())">
                  @if (trabajando()) { <span class="spinner"></span> } Desactivar
                </button>
                <button type="button" class="btn btn-ghost" [disabled]="trabajando() || espera() > 0" (click)="enviarCodigoCorreo('correo-desactivando')">
                  @if (espera() > 0) { Reenviar en {{ espera() }} s } @else { Reenviar código }
                </button>
                <button type="button" class="btn-link" (click)="cancelar()">Cancelar</button>
              </div>
            }
          }
        </div>

        <div class="card card-pad stack">
          <h2>Consejos de seguridad</h2>
          <ul class="consejos">
            <li><app-icon name="lock" [size]="16" /> Usa una contraseña que no uses en otros sitios.</li>
            <li><app-icon name="message" [size]="16" /> Nunca compartas tus códigos: nadie de Academia te los pedirá por WhatsApp ni por teléfono.</li>
            <li><app-icon name="alert-triangle" [size]="16" /> Si recibes un código que no pediste, alguien conoce tu contraseña: cámbiala.</li>
          </ul>
        </div>
      }
    </section>
  `,
})
export class CuentaComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly usuario = this.auth.usuario;
  protected readonly modo = signal<Modo>('reposo');
  protected readonly config = signal<Configurar2faResponse | null>(null);
  protected readonly qr = signal<string | null>(null);
  protected readonly codigo = signal('');
  protected readonly trabajando = signal(false);
  /** Qué botón está cargando en la vista de métodos. */
  protected readonly accion = signal<'app' | 'correo' | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly copiado = signal(false);
  protected readonly destino = signal('');
  protected readonly espera = signal(0);

  /** Método activo. Sesiones guardadas antes de esta versión no traen metodo2fa: si tienen 2FA era por app. */
  protected readonly metodo = computed<Metodo2fa | null>(() => {
    const u = this.usuario();
    if (!u?.dosFactores) return null;
    return u.metodo2fa ?? 'APP';
  });
  protected readonly iniciales = computed(() =>
    (this.usuario()?.nombre ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join(''),
  );
  protected readonly claveFormateada = computed(() => (this.config()?.secreto ?? '').replace(/(.{4})/g, '$1 ').trim());

  private reloj: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Sincroniza el estado real del 2FA con el servidor (la sesión guardada puede estar desactualizada)
    this.auth.perfil().subscribe({ error: () => undefined });
    inject(DestroyRef).onDestroy(() => this.detenerReloj());
  }

  /* ---------- app autenticadora ---------- */
  protected iniciarConfiguracionApp(): void {
    this.empezar('app');
    this.auth.configurar2fa().subscribe({
      next: async (c) => {
        this.config.set(c);
        try {
          this.qr.set(await toDataURL(c.otpauthUri, { width: 200, margin: 1, errorCorrectionLevel: 'M' }));
        } catch {
          this.qr.set(null); // queda la clave escrita como alternativa
        }
        this.codigo.set('');
        this.modo.set('app-configurando');
        this.trabajando.set(false);
        this.accion.set(null);
      },
      error: (e: unknown) => this.fallo(e),
    });
  }

  protected activarApp(codigo: string): void {
    if (codigo.length !== 6 || this.trabajando()) return;
    this.empezar();
    this.auth.activar2fa(codigo).subscribe({
      next: () => {
        this.toast.exito('Verificación en dos pasos activada con tu app autenticadora.');
        this.terminar();
      },
      error: (e: unknown) => this.fallo(e),
    });
  }

  protected iniciarDesactivacionApp(): void {
    this.error.set(null);
    this.codigo.set('');
    this.modo.set('app-desactivando');
  }

  protected desactivarApp(codigo: string): void {
    if (codigo.length !== 6 || this.trabajando()) return;
    this.empezar();
    this.auth.desactivar2fa(codigo).subscribe({
      next: () => {
        this.toast.info('Verificación en dos pasos desactivada.');
        this.terminar();
      },
      error: (e: unknown) => this.fallo(e),
    });
  }

  /* ---------- código por correo ---------- */
  /** Envía (o reenvía) el código y pasa a la pantalla donde se ingresa. */
  protected enviarCodigoCorreo(siguiente: 'correo-activando' | 'correo-desactivando'): void {
    if (this.trabajando() || (this.modo() === siguiente && this.espera() > 0)) return;
    this.empezar('correo');
    this.auth.enviarCodigoCorreo().subscribe({
      next: (r) => {
        const reenvio = this.modo() === siguiente;
        this.destino.set(r.destino);
        this.codigo.set('');
        this.modo.set(siguiente);
        this.trabajando.set(false);
        this.accion.set(null);
        this.iniciarEspera(r.segundosParaReenviar);
        if (reenvio) this.toast.info(`Te enviamos un código nuevo a ${r.destino}.`);
      },
      error: (e: unknown) => {
        const espera = /Espera (\d+) segundos/.exec(mensajeDe(e));
        if (espera) {
          this.iniciarEspera(Number(espera[1]));
          // Ya le enviamos un código hace menos de un minuto y sigue sirviendo: pasa directo a ingresarlo
          if (this.modo() === 'reposo') {
            this.destino.set(this.usuario()?.email ?? 'tu correo');
            this.modo.set(siguiente);
            this.trabajando.set(false);
            this.accion.set(null);
            return;
          }
        }
        this.fallo(e);
      },
    });
  }

  protected confirmarCorreo(codigo: string): void {
    if (codigo.length !== 6 || this.trabajando()) return;
    const activando = this.modo() === 'correo-activando';
    this.empezar();
    (activando ? this.auth.activarCorreo2fa(codigo) : this.auth.desactivarCorreo2fa(codigo)).subscribe({
      next: () => {
        if (activando) this.toast.exito('Listo: desde ahora te enviaremos un código a tu correo al ingresar.');
        else this.toast.info('Verificación por correo desactivada.');
        this.terminar();
      },
      error: (e: unknown) => this.fallo(e),
    });
  }

  /* ---------- comunes ---------- */
  protected cancelar(): void {
    this.terminar();
  }

  protected async copiarClave(): Promise<void> {
    const clave = this.config()?.secreto;
    if (!clave) return;
    try {
      await navigator.clipboard.writeText(clave);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    } catch {
      this.toast.info('No pudimos copiarla automáticamente. Selecciónala y cópiala a mano.');
    }
  }

  private empezar(accion: 'app' | 'correo' | null = null): void {
    this.trabajando.set(true);
    this.accion.set(accion);
    this.error.set(null);
  }

  private fallo(e: unknown): void {
    this.trabajando.set(false);
    this.accion.set(null);
    this.codigo.set('');
    this.error.set(mensajeDe(e));
  }

  private iniciarEspera(segundos: number): void {
    this.detenerReloj();
    this.espera.set(segundos);
    this.reloj = setInterval(() => {
      this.espera.update((s) => Math.max(0, s - 1));
      if (this.espera() === 0) this.detenerReloj();
    }, 1000);
  }

  private detenerReloj(): void {
    if (this.reloj) clearInterval(this.reloj);
    this.reloj = null;
  }

  private terminar(): void {
    this.modo.set('reposo');
    this.config.set(null);
    this.qr.set(null);
    this.codigo.set('');
    this.error.set(null);
    this.trabajando.set(false);
    this.accion.set(null);
  }
}
