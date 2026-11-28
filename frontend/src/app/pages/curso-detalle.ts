import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatriculaApi } from '../core/api';
import { AuthService } from '../core/auth.service';
import { mensajeError } from '../core/errores';
import { Curso, Inscripcion } from '../core/models';
import { ToastService } from '../core/toast.service';
import { EstadoBadge } from '../shared/estado-badge';
import { FechaCursoPipe } from '../shared/fecha-curso.pipe';

@Component({
  selector: 'app-curso-detalle',
  imports: [RouterLink, CurrencyPipe, FechaCursoPipe, EstadoBadge],
  template: `
    <div class="contenedor pagina">
      <a routerLink="/" class="chico">← Volver al catalogo</a>

      @if (cargando()) {
        <div class="esqueleto mt" style="height: 320px"></div>
      } @else if (error()) {
        <div class="alerta alerta-error mt">{{ error() }}</div>
      } @else if (curso(); as c) {
        <div class="detalle mt">
          <section class="tarjeta">
            <div class="fila"><app-estado [estado]="c.modalidad" /><span class="suave chico">{{ c.codigo }}</span></div>
            <h1 class="mt">{{ c.nombre }}</h1>
            <p class="suave">{{ c.descripcion }}</p>
            <div class="grid grid-2 mt">
              <div class="dato"><span>Fecha de inicio</span><b>{{ c.fechaInicio | fechaCurso }}</b></div>
              <div class="dato"><span>Horario</span><b>{{ c.horario || 'Por confirmar' }}</b></div>
              <div class="dato"><span>Modalidad</span><b>{{ c.modalidad === 'ONLINE' ? 'Clases en vivo por videollamada' : 'Clases en aula' }}</b></div>
              <div class="dato"><span>{{ c.modalidad === 'ONLINE' ? 'Enlace de clase' : 'Lugar' }}</span><b>{{ c.ubicacion }}</b></div>
            </div>
          </section>

          <aside class="tarjeta compra">
            <span class="suave">Inversion</span>
            <div class="precio">{{ c.precio | currency: c.moneda : 'symbol-narrow' : '1.2-2' }}</div>
            <div class="fila-entre chico mt"><span>Cupos disponibles</span><b>{{ c.cuposDisponibles ?? c.cupos }} de {{ c.cupos }}</b></div>

            @if (inscripcion(); as i) {
              <div class="alerta alerta-ok mt">
                ¡Inscripcion registrada! Completa el pago para confirmar tu matricula.
              </div>
              @if (i.linkPago) {
                <a class="btn btn-primario btn-bloque" [href]="i.linkPago">Ir a pagar con Mercado Pago</a>
              } @else {
                <div class="alerta alerta-warn">El servicio de pagos no respondio. Podras generar el link de pago desde "Mis cursos".</div>
              }
              <a routerLink="/mis-inscripciones" class="btn btn-bloque mt">Ver mis cursos</a>
            } @else {
              <button class="btn btn-primario btn-bloque mt" [disabled]="procesando() || (c.cuposDisponibles ?? 1) <= 0" (click)="inscribirme(c)">
                @if (procesando()) { <span class="girando"></span> Registrando... } @else { Inscribirme }
              </button>
              @if ((c.cuposDisponibles ?? 1) <= 0) { <p class="chico suave mt">No quedan cupos para este curso.</p> }
              <ul class="beneficios chico suave">
                <li>✔ Pago seguro con Mercado Pago</li>
                <li>✔ Comprobante PDF a tu correo</li>
                <li>✔ Avisos y recordatorio por WhatsApp</li>
              </ul>
            }
          </aside>
        </div>
      }
    </div>
  `,
  styles: [`
    .detalle { display: grid; grid-template-columns: 1fr 340px; gap: 20px; align-items: start; }
    @media (max-width: 860px) { .detalle { grid-template-columns: 1fr; } }
    .dato { display: flex; flex-direction: column; background: var(--superficie-2); border-radius: var(--radio-chico); padding: 12px 14px; }
    .dato span { font-size: .8rem; color: var(--texto-suave); }
    .dato b { word-break: break-word; }
    .compra { position: sticky; top: 80px; }
    .precio { font-size: 2.1rem; font-weight: 800; }
    .beneficios { list-style: none; padding: 0; margin: 14px 0 0; display: flex; flex-direction: column; gap: 4px; }
  `],
})
export class CursoDetallePage implements OnInit {
  readonly id = input.required<string>();
  private readonly api = inject(MatriculaApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly curso = signal<Curso | null>(null);
  protected readonly inscripcion = signal<Inscripcion | null>(null);
  protected readonly cargando = signal(true);
  protected readonly procesando = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.api.curso(this.id()).subscribe({
      next: (c) => { this.curso.set(c); this.cargando.set(false); },
      error: (e) => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  protected inscribirme(c: Curso): void {
    if (!this.auth.token) {
      this.router.navigate(['/login'], { queryParams: { volver: `/cursos/${c.id}` } });
      return;
    }
    this.procesando.set(true);
    this.api.inscribir(c.id).subscribe({
      next: (i) => {
        this.inscripcion.set(i);
        this.procesando.set(false);
        this.toast.ok('Inscripcion registrada. Te enviamos la informacion por correo y WhatsApp.');
      },
      error: (e) => { this.procesando.set(false); this.toast.error(mensajeError(e)); },
    });
  }
}
