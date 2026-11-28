import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { mensajeError } from '../core/errores';
import { LoginResponse } from '../core/models';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="contenedor pagina">
      <div class="tarjeta caja">
        @if (paso() === 1) {
          <h1>Ingresar</h1>
          <p class="suave">Accede para inscribirte, pagar y ver tus comprobantes.</p>
          @if (expirada()) { <div class="alerta alerta-info">Tu sesion expiro. Vuelve a ingresar.</div> }
          @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
          <form (ngSubmit)="entrar()" #f="ngForm">
            <div class="campo">
              <label for="email">Correo</label>
              <input id="email" name="email" type="email" required [(ngModel)]="email" autocomplete="email">
            </div>
            <div class="campo">
              <label for="pass">Contrasena</label>
              <input id="pass" name="password" type="password" required [(ngModel)]="password" autocomplete="current-password">
            </div>
            <button class="btn btn-primario btn-bloque" [disabled]="f.invalid || cargando()">
              @if (cargando()) { <span class="girando"></span> } Ingresar
            </button>
          </form>
          <p class="chico suave mt centro">¿No tienes cuenta? <a routerLink="/registro" [queryParams]="volver() ? { volver: volver() } : {}">Crear cuenta</a></p>
          <p class="chico suave centro">Por seguridad, 5 intentos fallidos bloquean la cuenta y la IP temporalmente.</p>
        } @else {
          <h1>Verificacion en dos pasos</h1>
          <p class="suave">Abre tu app autenticadora (Google o Microsoft Authenticator) e ingresa el codigo de 6 digitos.</p>
          @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
          <form (ngSubmit)="verificar()">
            <div class="campo">
              <label for="codigo">Codigo</label>
              <input id="codigo" name="codigo" class="codigo-2fa" inputmode="numeric" maxlength="6" autocomplete="one-time-code"
                     required pattern="[0-9]{6}" [(ngModel)]="codigo">
            </div>
            <button class="btn btn-primario btn-bloque" [disabled]="codigo.length !== 6 || cargando()">
              @if (cargando()) { <span class="girando"></span> } Verificar
            </button>
          </form>
          <button class="btn btn-texto mt" (click)="paso.set(1); codigo = ''; error.set(null)">← Volver</button>
        }
      </div>
    </div>
  `,
  styles: [`.caja { max-width: 420px; margin: 20px auto; padding: 28px; }`],
})
export class LoginPage {
  readonly volver = input<string>();
  readonly expirada = input<string>();
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected email = '';
  protected password = '';
  protected codigo = '';
  protected readonly paso = signal<1 | 2>(1);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  private tokenTemporal = '';

  protected entrar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: (r) => {
        this.cargando.set(false);
        if (r.requiere2fa && r.tokenTemporal) {
          this.tokenTemporal = r.tokenTemporal;
          this.paso.set(2);
        } else {
          this.exito(r);
        }
      },
      error: (e) => { this.cargando.set(false); this.error.set(mensajeError(e)); },
    });
  }

  protected verificar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.auth.verificar2fa(this.tokenTemporal, this.codigo).subscribe({
      next: (r) => { this.cargando.set(false); this.exito(r); },
      error: (e) => { this.cargando.set(false); this.codigo = ''; this.error.set(mensajeError(e)); },
    });
  }

  private exito(r: LoginResponse): void {
    this.toast.ok(`¡Hola, ${r.usuario?.nombre.split(' ')[0] ?? ''}!`);
    const destino = this.volver() || (r.usuario?.rol === 'ADMIN' ? '/admin' : '/mis-inscripciones');
    this.router.navigateByUrl(destino);
  }
}
