import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { SistemaApi } from './core/api';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="barra-sup">
      <div class="contenedor nav">
        <a routerLink="/" class="marca" (click)="menuAbierto.set(false)">
          <span class="logo">A+</span><span>Academia<b>+</b></span>
        </a>
        <button class="hamburguesa" (click)="menuAbierto.set(!menuAbierto())" aria-label="Abrir menu">☰</button>

        <nav class="enlaces" [class.abierto]="menuAbierto()">
          <a routerLink="/" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: true }">Cursos</a>
          @if (auth.logueado()) {
            <a routerLink="/mis-inscripciones" routerLinkActive="activo">Mis cursos</a>
            <a routerLink="/mis-comprobantes" routerLinkActive="activo">Comprobantes</a>
            <a routerLink="/asistente" routerLinkActive="activo">Asistente</a>
            @if (auth.esAdmin()) {
              <a routerLink="/admin" routerLinkActive="activo" class="admin">Panel admin</a>
            }
          }
          <a routerLink="/estado" routerLinkActive="activo">Estado</a>
          <span class="separador"></span>
          @if (auth.usuario(); as u) {
            <a routerLink="/perfil" routerLinkActive="activo" class="usuario" title="Mi cuenta">
              <span class="avatar">{{ u.nombre.charAt(0) }}</span>{{ primerNombre(u.nombre) }}
            </a>
            <button class="btn btn-chico" (click)="salir()">Salir</button>
          } @else {
            <a routerLink="/login" class="btn btn-chico">Ingresar</a>
            <a routerLink="/registro" class="btn btn-chico btn-primario">Crear cuenta</a>
          }
        </nav>
      </div>
    </header>

    <main>
      <router-outlet />
    </main>

    <footer class="pie">
      <div class="contenedor fila-entre">
        <span>Academia+ · Plataforma de cursos con microservicios</span>
        <span class="suave chico">Angular · Spring Boot · PostgreSQL · RabbitMQ · Mercado Pago · WhatsApp</span>
      </div>
    </footer>

    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="'toast ' + t.tipo">
          <span>{{ t.texto }}</span>
          <button (click)="toast.cerrar(t.id)" aria-label="Cerrar">×</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .barra-sup { position: sticky; top: 0; z-index: 50; background: color-mix(in srgb, var(--superficie) 92%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--borde); }
    .nav { display: flex; align-items: center; gap: 16px; min-height: 62px; }
    .marca { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.1rem; color: var(--texto); text-decoration: none; }
    .marca b { color: var(--primario); }
    .logo { width: 32px; height: 32px; border-radius: 9px; background: var(--primario); color: #fff; display: grid; place-items: center; font-size: .85rem; }
    .enlaces { display: flex; align-items: center; gap: 4px; flex: 1; }
    .enlaces > a:not(.btn) { color: var(--texto-suave); font-weight: 600; padding: 8px 10px; border-radius: 8px; text-decoration: none; }
    .enlaces > a:not(.btn):hover { background: var(--superficie-2); color: var(--texto); }
    .enlaces > a.activo { color: var(--primario); background: var(--primario-suave); }
    .enlaces a.admin { color: var(--violeta); }
    .separador { flex: 1; }
    .usuario { display: flex; align-items: center; gap: 8px; }
    .avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--primario-suave); color: var(--primario); display: grid; place-items: center; font-weight: 800; text-transform: uppercase; }
    .hamburguesa { display: none; margin-left: auto; border: 1px solid var(--borde); background: var(--superficie); color: var(--texto); border-radius: 8px; padding: 6px 10px; font-size: 1.1rem; cursor: pointer; }
    main { min-height: calc(100vh - 62px - 64px); }
    .pie { border-top: 1px solid var(--borde); padding: 20px 0; color: var(--texto-suave); font-size: .9rem; }
    @media (max-width: 900px) {
      .hamburguesa { display: block; }
      .enlaces { display: none; position: absolute; top: 62px; left: 0; right: 0; flex-direction: column; align-items: stretch; background: var(--superficie); border-bottom: 1px solid var(--borde); padding: 10px 16px 16px; box-shadow: var(--sombra); }
      .enlaces.abierto { display: flex; }
      .separador { display: none; }
    }
  `],
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly toast = inject(ToastService);
  private readonly sistema = inject(SistemaApi);
  private readonly router = inject(Router);
  protected readonly menuAbierto = signal(false);

  ngOnInit(): void {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.menuAbierto.set(false));
    // En Render (plan free) los servicios se duermen tras 15 min sin trafico.
    // Esta consulta al gateway "despierta" a los 4 microservicios mientras alguien usa la web.
    this.sistema.estado().subscribe({ error: () => undefined });
  }

  protected primerNombre(nombre: string): string {
    return nombre.split(' ')[0];
  }

  protected salir(): void {
    this.auth.logout();
    this.toast.info('Sesion cerrada');
  }
}
