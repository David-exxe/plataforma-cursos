import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { mensajeError } from '../core/errores';
import { RegistroRequest } from '../core/models';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-registro',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="contenedor pagina">
      <div class="tarjeta caja">
        <h1>Crear cuenta</h1>
        <p class="suave">Usa tu numero de WhatsApp: ahi te avisaremos de tu pago y del inicio de clases.</p>
        @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
        <form (ngSubmit)="registrar()" #f="ngForm">
          <div class="campo">
            <label for="nombre">Nombre completo</label>
            <input id="nombre" name="nombre" required maxlength="120" [(ngModel)]="datos.nombre" autocomplete="name">
          </div>
          <div class="grid-form">
            <div class="campo">
              <label for="email">Correo</label>
              <input id="email" name="email" type="email" required email [(ngModel)]="datos.email" autocomplete="email">
            </div>
            <div class="campo">
              <label for="tel">WhatsApp</label>
              <input id="tel" name="telefono" required pattern="^\\+?[0-9 ]{9,15}$" placeholder="987654321" [(ngModel)]="datos.telefono" autocomplete="tel">
              <span class="ayuda">9 digitos (Peru) o con codigo de pais</span>
            </div>
            <div class="campo">
              <label for="doc">DNI / CE</label>
              <input id="doc" name="documento" required pattern="^[0-9A-Za-z]{8,12}$" [(ngModel)]="datos.documento">
              <span class="ayuda">Aparece en tu comprobante</span>
            </div>
            <div class="campo">
              <label for="pass">Contrasena</label>
              <input id="pass" name="password" type="password" required minlength="8" pattern="^(?=.*[A-Za-z])(?=.*\\d).+$"
                     [(ngModel)]="datos.password" autocomplete="new-password">
              <span class="ayuda">Minimo 8 caracteres, con letras y numeros</span>
            </div>
          </div>
          <button class="btn btn-primario btn-bloque" [disabled]="f.invalid || cargando()">
            @if (cargando()) { <span class="girando"></span> } Crear cuenta
          </button>
        </form>
        <p class="chico suave mt centro">¿Ya tienes cuenta? <a routerLink="/login">Ingresar</a></p>
      </div>
    </div>
  `,
  styles: [`.caja { max-width: 560px; margin: 20px auto; padding: 28px; }`],
})
export class RegistroPage {
  readonly volver = input<string>();
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected datos: RegistroRequest = { nombre: '', email: '', telefono: '', documento: '', password: '' };
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected registrar(): void {
    this.cargando.set(true);
    this.error.set(null);
    const d = { ...this.datos, email: this.datos.email.trim(), nombre: this.datos.nombre.trim() };
    this.auth.registrar(d)
      .pipe(switchMap(() => this.auth.login(d.email, d.password)))
      .subscribe({
        next: () => {
          this.toast.ok('Cuenta creada. ¡Bienvenido(a)!');
          this.router.navigateByUrl(this.volver() || '/');
        },
        error: (e) => { this.cargando.set(false); this.error.set(mensajeError(e)); },
      });
  }
}
