import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { mensajeDe } from '../../core/http/api-error';
import { ConfirmService } from '../../core/services/confirm.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/icon.component';

/**
 * Perfil + verificación en dos pasos por correo:
 * activada, al iniciar sesión se envía un código de 6 dígitos al correo del usuario.
 */
@Component({
  selector: 'app-cuenta',
  imports: [IconComponent],
  template: `
    <section class="container page page-estrecha">
      <header class="page-head"><h1>Mi cuenta</h1></header>

      @if (usuario(); as u) {
        <div class="card card-pad stack">
          <h2>Tus datos</h2>
          <dl class="datos">
            <div><dt>Nombre</dt><dd>{{ u.nombre }}</dd></div>
            <div><dt>Correo</dt><dd>{{ u.email }}</dd></div>
            <div><dt>Celular (WhatsApp)</dt><dd class="num">{{ u.telefono }}</dd></div>
            <div><dt>Tipo de cuenta</dt><dd>{{ u.rol === 'ADMIN' ? 'Administrador' : 'Estudiante' }}</dd></div>
          </dl>
        </div>

        <div class="card card-pad stack seguridad">
          <div class="row">
            <h2>Verificación en dos pasos</h2>
            <span class="spacer"></span>
            <span class="badge" [class.badge-ok]="u.dosFactores" [class.badge-neutral]="!u.dosFactores">{{ u.dosFactores ? 'Activada' : 'Desactivada' }}</span>
          </div>
          <p class="muted">Al ingresar te enviaremos, además de pedir tu contraseña, un código de 6 dígitos a tu correo <strong>{{ u.email }}</strong>.</p>

          @if (!u.dosFactores && u.rol === 'ADMIN') {
            <div class="alert alert-warn"><app-icon name="alert-triangle" [size]="18" /><div>Como administrador, te recomendamos activarla: tu cuenta gestiona pagos y datos de estudiantes.</div></div>
          }
          @if (error()) {
            <div class="alert alert-bad" role="alert"><app-icon name="alert-circle" [size]="18" /><div>{{ error() }}</div></div>
          }

          <div class="row">
            @if (u.dosFactores) {
              <button type="button" class="btn btn-ghost" [disabled]="trabajando()" (click)="desactivar()">
                @if (trabajando()) { <span class="spinner"></span> } Desactivar
              </button>
            } @else {
              <button type="button" class="btn btn-brand" [disabled]="trabajando()" (click)="activar()">
                @if (trabajando()) { <span class="spinner"></span> } <app-icon name="mail" [size]="16" /> Activar verificación
              </button>
            }
          </div>
        </div>
      }
    </section>
  `,
})
export class CuentaComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly usuario = this.auth.usuario;
  protected readonly trabajando = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Sincroniza el estado real del 2FA con el servidor (la sesión guardada puede estar desactualizada)
    this.auth.perfil().subscribe({ error: () => undefined });
  }

  protected async activar(): Promise<void> {
    const u = this.usuario();
    if (!u || this.trabajando()) return;
    const ok = await this.confirm.preguntar({
      titulo: 'Activar verificación en dos pasos',
      mensaje: `Cada vez que inicies sesión te enviaremos un código a ${u.email}. Necesitarás acceso a ese correo para ingresar.`,
      confirmar: 'Activar',
    });
    if (!ok) return;
    this.cambiar(this.auth.activar2fa(), 'Verificación en dos pasos activada.');
  }

  protected async desactivar(): Promise<void> {
    if (this.trabajando()) return;
    const ok = await this.confirm.preguntar({
      titulo: 'Desactivar verificación en dos pasos',
      mensaje: 'Tu cuenta quedará protegida solo con tu contraseña.',
      confirmar: 'Desactivar',
      peligro: true,
    });
    if (!ok) return;
    this.cambiar(this.auth.desactivar2fa(), 'Verificación en dos pasos desactivada.');
  }

  private cambiar(llamada: ReturnType<AuthService['activar2fa']>, mensaje: string): void {
    this.trabajando.set(true);
    this.error.set(null);
    llamada.subscribe({
      next: () => {
        this.toast.exito(mensaje);
        this.trabajando.set(false);
      },
      error: (e: unknown) => {
        this.trabajando.set(false);
        this.error.set(mensajeDe(e));
      },
    });
  }
}
