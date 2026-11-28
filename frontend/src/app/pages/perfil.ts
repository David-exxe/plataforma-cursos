import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import * as QRCode from 'qrcode';
import { MatriculaApi } from '../core/api';
import { AuthService } from '../core/auth.service';
import { mensajeError } from '../core/errores';
import { Configurar2fa } from '../core/models';
import { ToastService } from '../core/toast.service';
import { EstadoBadge } from '../shared/estado-badge';

@Component({
  selector: 'app-perfil',
  imports: [FormsModule, EstadoBadge],
  template: `
    <div class="contenedor pagina">
      <div class="encabezado-pagina"><div><h1>Mi cuenta</h1><p>Datos de tu cuenta y seguridad.</p></div></div>

      <div class="grid grid-2">
        @if (auth.usuario(); as u) {
          <section class="tarjeta">
            <h2>Datos</h2>
            <dl class="datos">
              <dt>Nombre</dt><dd>{{ u.nombre }}</dd>
              <dt>Correo</dt><dd>{{ u.email }}</dd>
              <dt>WhatsApp</dt><dd>{{ telefono(u.telefono) }}</dd>
              <dt>Rol</dt><dd><app-estado [estado]="u.rol" /></dd>
            </dl>
          </section>

          <section class="tarjeta">
            <div class="fila-entre">
              <h2>Verificacion en dos pasos (2FA)</h2>
              <span class="badge" [class.ok]="u.dosFactores" [class.neutro]="!u.dosFactores">{{ u.dosFactores ? 'Activa' : 'Inactiva' }}</span>
            </div>
            <p class="suave">Ademas de tu contrasena, se pedira un codigo de 6 digitos de Google Authenticator o Microsoft Authenticator.
              @if (u.rol === 'ADMIN') { <b>Recomendado para administradores.</b> }</p>

            @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }

            @if (!u.dosFactores) {
              @if (!config()) {
                <button class="btn btn-primario" [disabled]="cargando()" (click)="configurar()">Activar 2FA</button>
              } @else {
                <ol class="instrucciones">
                  <li>Escanea este codigo QR con tu app autenticadora:</li>
                </ol>
                @if (qr()) { <img [src]="qr()" alt="Codigo QR para 2FA" class="qr"> }
                <p class="chico suave">¿No puedes escanear? Ingresa esta clave manualmente: <code>{{ config()?.secreto }}</code></p>
                <ol class="instrucciones" start="2"><li>Escribe el codigo que muestra la app para confirmar:</li></ol>
                <div class="fila">
                  <input class="codigo-2fa" maxlength="6" inputmode="numeric" placeholder="000000" [(ngModel)]="codigo" style="max-width: 220px">
                  <button class="btn btn-primario" [disabled]="codigo.length !== 6 || cargando()" (click)="activar()">Confirmar</button>
                </div>
              }
            } @else {
              <p>Para desactivarla, ingresa un codigo actual de tu app:</p>
              <div class="fila">
                <input class="codigo-2fa" maxlength="6" inputmode="numeric" placeholder="000000" [(ngModel)]="codigo" style="max-width: 220px">
                <button class="btn btn-peligro" [disabled]="codigo.length !== 6 || cargando()" (click)="desactivar()">Desactivar 2FA</button>
              </div>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: [`
    .datos { display: grid; grid-template-columns: 110px 1fr; gap: 8px 12px; margin: 0; }
    .datos dt { color: var(--texto-suave); }
    .datos dd { margin: 0; font-weight: 600; word-break: break-word; }
    .qr { width: 200px; height: 200px; background: #fff; padding: 8px; border-radius: 12px; border: 1px solid var(--borde); display: block; margin: 8px 0; }
    .instrucciones { padding-left: 20px; margin: 10px 0 4px; }
  `],
})
export class PerfilPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(MatriculaApi);
  private readonly toast = inject(ToastService);

  protected readonly config = signal<Configurar2fa | null>(null);
  protected readonly qr = signal<string | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected codigo = '';

  ngOnInit(): void {
    this.auth.refrescarPerfil().subscribe({ error: () => undefined });
  }

  /** Muestra el telefono con un solo "+" aunque el backend lo guarde con o sin el. */
  protected telefono(t: string | null | undefined): string {
    const limpio = (t ?? '').trim().replace(/^\++/, '');
    return limpio ? `+${limpio}` : '-';
  }

  protected configurar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.configurar2fa().subscribe({
      next: async (c) => {
        this.config.set(c);
        this.cargando.set(false);
        try {
          this.qr.set(await QRCode.toDataURL(c.otpauthUri, { width: 200, margin: 1 }));
        } catch {
          this.qr.set(null);
        }
      },
      error: (e) => { this.cargando.set(false); this.error.set(mensajeError(e)); },
    });
  }

  protected activar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.activar2fa(this.codigo).subscribe({
      next: (u) => {
        this.auth.actualizarUsuario(u);
        this.config.set(null);
        this.qr.set(null);
        this.codigo = '';
        this.cargando.set(false);
        this.toast.ok('2FA activado. La proxima vez que ingreses te pediremos el codigo.');
      },
      error: (e) => { this.cargando.set(false); this.error.set(mensajeError(e)); },
    });
  }

  protected desactivar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.desactivar2fa(this.codigo).subscribe({
      next: (u) => { this.auth.actualizarUsuario(u); this.codigo = ''; this.cargando.set(false); this.toast.info('2FA desactivado'); },
      error: (e) => { this.cargando.set(false); this.error.set(mensajeError(e)); },
    });
  }
}
