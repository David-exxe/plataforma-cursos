import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="contenedor admin">
      <aside class="lateral">
        <div class="titulo">Panel admin</div>
        @for (l of enlaces; track l.ruta) {
          <a [routerLink]="l.ruta" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: l.ruta === '/admin' }">
            <span>{{ l.icono }}</span>{{ l.texto }}<small>{{ l.servicio }}</small>
          </a>
        }
      </aside>
      <section class="contenido">
        <router-outlet />
      </section>
    </div>
  `,
  styles: [`
    .admin { display: grid; grid-template-columns: 230px 1fr; gap: 24px; padding-top: 24px; padding-bottom: 48px; }
    .lateral { display: flex; flex-direction: column; gap: 2px; position: sticky; top: 80px; align-self: start; }
    .titulo { font-size: .75rem; text-transform: uppercase; letter-spacing: .06em; color: var(--texto-suave); padding: 0 12px 8px; font-weight: 700; }
    .lateral a { display: grid; grid-template-columns: 24px 1fr; padding: 8px 12px; border-radius: 9px; color: var(--texto); font-weight: 600; text-decoration: none; }
    .lateral a small { grid-column: 2; font-weight: 400; font-size: .72rem; color: var(--texto-suave); }
    .lateral a:hover { background: var(--superficie-2); }
    .lateral a.activo { background: var(--primario-suave); color: var(--primario); }
    .contenido { min-width: 0; }
    @media (max-width: 860px) {
      .admin { grid-template-columns: 1fr; }
      .lateral { position: static; flex-direction: row; overflow-x: auto; gap: 6px; }
      .lateral .titulo { display: none; }
      .lateral a { grid-template-columns: auto; white-space: nowrap; }
      .lateral a small { display: none; }
    }
  `],
})
export class AdminLayout {
  protected readonly enlaces = [
    { ruta: '/admin', icono: '📊', texto: 'Resumen', servicio: 'todos los servicios' },
    { ruta: '/admin/cursos', icono: '🎓', texto: 'Cursos', servicio: 'matricula' },
    { ruta: '/admin/inscripciones', icono: '📝', texto: 'Inscripciones', servicio: 'matricula' },
    { ruta: '/admin/pagos', icono: '💳', texto: 'Pagos', servicio: 'pagos' },
    { ruta: '/admin/comprobantes', icono: '📄', texto: 'Comprobantes', servicio: 'comprobantes' },
    { ruta: '/admin/notificaciones', icono: '💬', texto: 'WhatsApp', servicio: 'notificaciones' },
    { ruta: '/admin/seguridad', icono: '🛡️', texto: 'Seguridad', servicio: 'api-gateway' },
  ];
}
