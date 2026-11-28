import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ComprobantesApi, MatriculaApi } from '../core/api';
import { mensajeError } from '../core/errores';
import { Comprobante, Inscripcion } from '../core/models';
import { ToastService } from '../core/toast.service';
import { EstadoBadge } from '../shared/estado-badge';
import { FechaCursoPipe } from '../shared/fecha-curso.pipe';

@Component({
  selector: 'app-mis-inscripciones',
  imports: [RouterLink, CurrencyPipe, DatePipe, FechaCursoPipe, EstadoBadge],
  template: `
    <div class="contenedor pagina">
      <div class="encabezado-pagina">
        <div>
          <h1>Mis cursos</h1>
          <p>Estado de cada inscripcion, pago y comprobante.</p>
        </div>
        <a routerLink="/" class="btn">Ver mas cursos</a>
      </div>

      @if (errorComprobantes()) {
        <div class="alerta alerta-warn">
          No pudimos consultar tus comprobantes ({{ errorComprobantes() }}). Tus inscripciones se muestran igual:
          cada microservicio funciona de forma independiente.
        </div>
      }

      @if (cargando()) {
        <div class="pila">@for (i of [1, 2]; track i) { <div class="esqueleto" style="height: 150px"></div> }</div>
      } @else if (error()) {
        <div class="alerta alerta-error">{{ error() }} <button class="btn btn-chico" (click)="cargar()">Reintentar</button></div>
      } @else {
        <div class="pila">
          @for (i of inscripciones(); track i.id) {
            <article class="tarjeta inscripcion">
              <div class="fila-entre">
                <div>
                  <h3>{{ i.curso }}</h3>
                  <div class="fila chico suave">
                    <app-estado [estado]="i.modalidad" />
                    <span>Inicia el {{ i.fechaInicio | fechaCurso }}</span>
                    <span>· Inscripcion #{{ i.id }}</span>
                  </div>
                </div>
                <div class="derecha">
                  <app-estado [estado]="i.estado" />
                  <div class="monto">{{ i.monto | currency: i.moneda : 'symbol-narrow' : '1.2-2' }}</div>
                </div>
              </div>

              <ol class="progreso">
                <li class="hecho"><span>1</span>Inscrito<small>matricula</small></li>
                <li [class.hecho]="i.estado === 'PAGADA'" [class.fallo]="i.estado === 'VENCIDA' || i.estado === 'CANCELADA'">
                  <span>2</span>Pago confirmado<small>pagos</small>
                </li>
                <li [class.hecho]="comprobante(i.id)?.estadoEnvio === 'ENVIADO'" [class.fallo]="comprobante(i.id)?.estadoEnvio === 'FALLIDO'">
                  <span>3</span>Comprobante<small>comprobantes</small>
                </li>
              </ol>

              @switch (i.estado) {
                @case ('PENDIENTE_PAGO') {
                  <div class="fila">
                    @if (i.linkPago) {
                      <a class="btn btn-primario" [href]="i.linkPago">Pagar ahora</a>
                    } @else {
                      <button class="btn btn-primario" [disabled]="ocupado() === i.id" (click)="generarLink(i)">Generar link de pago</button>
                    }
                    <button class="btn btn-peligro" [disabled]="ocupado() === i.id" (click)="cancelar(i)">Cancelar</button>
                    <span class="chico suave">Tienes 72 h para pagar; luego el cupo se libera.</span>
                  </div>
                }
                @case ('PAGADA') {
                  <div class="acceso">
                    <div><span class="suave chico">Horario</span><br><b>{{ i.horario }}</b></div>
                    <div>
                      <span class="suave chico">{{ i.modalidad === 'ONLINE' ? 'Enlace de clase' : 'Lugar' }}</span><br>
                      @if (i.modalidad === 'ONLINE' && i.ubicacion) { <a [href]="i.ubicacion" target="_blank" rel="noopener"><b>{{ i.ubicacion }}</b></a> }
                      @else { <b>{{ i.ubicacion }}</b> }
                    </div>
                    <div><span class="suave chico">Pagado el</span><br><b>{{ i.fechaPago | date: 'dd/MM/yyyy HH:mm' }}</b></div>
                    @if (comprobante(i.id); as c) {
                      <div><span class="suave chico">Comprobante</span><br><a routerLink="/mis-comprobantes"><b>{{ c.numero }}</b></a></div>
                    }
                  </div>
                }
                @default {
                  <p class="chico suave">Esta inscripcion ya no esta activa. Puedes volver a inscribirte desde el catalogo.</p>
                }
              }
            </article>
          } @empty {
            <div class="vacio tarjeta">
              <div class="icono">📚</div>
              <p>Aun no te inscribiste a ningun curso.</p>
              <a routerLink="/" class="btn btn-primario">Explorar cursos</a>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .derecha { text-align: right; }
    .monto { font-weight: 800; font-size: 1.15rem; margin-top: 4px; }
    .progreso { list-style: none; display: flex; gap: 8px; padding: 0; margin: 18px 0; }
    .progreso li { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: .85rem; font-weight: 600; color: var(--texto-suave); position: relative; text-align: center; }
    .progreso li span { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--superficie-2); border: 2px solid var(--borde); }
    .progreso li small { font-weight: 400; font-size: .72rem; text-transform: uppercase; letter-spacing: .04em; }
    .progreso li.hecho { color: var(--ok); }
    .progreso li.hecho span { background: var(--ok); border-color: var(--ok); color: #fff; }
    .progreso li.fallo { color: var(--error); }
    .progreso li.fallo span { background: var(--error-suave); border-color: var(--error); }
    .acceso { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; background: var(--ok-suave); border-radius: var(--radio-chico); padding: 14px; word-break: break-word; }
  `],
})
export class MisInscripcionesPage implements OnInit {
  private readonly matricula = inject(MatriculaApi);
  private readonly comprobantes = inject(ComprobantesApi);
  private readonly toast = inject(ToastService);

  protected readonly inscripciones = signal<Inscripcion[]>([]);
  protected readonly listaComprobantes = signal<Comprobante[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly errorComprobantes = signal<string | null>(null);
  protected readonly ocupado = signal<number | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    // Dos microservicios distintos, dos llamadas independientes: si comprobantes falla, la lista se muestra igual.
    this.matricula.misInscripciones().subscribe({
      next: (l) => { this.inscripciones.set(l); this.cargando.set(false); },
      error: (e) => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
    this.comprobantes.mios().subscribe({
      next: (l) => { this.listaComprobantes.set(l); this.errorComprobantes.set(null); },
      error: (e) => this.errorComprobantes.set(mensajeError(e)),
    });
  }

  protected comprobante(inscripcionId: number): Comprobante | undefined {
    return this.listaComprobantes().find((c) => c.inscripcionId === inscripcionId);
  }

  protected generarLink(i: Inscripcion): void {
    this.ocupado.set(i.id);
    this.matricula.regenerarLink(i.id).subscribe({
      next: (n) => { this.reemplazar(n); this.ocupado.set(null); this.toast.ok('Link de pago generado'); },
      error: (e) => { this.ocupado.set(null); this.toast.error(mensajeError(e)); },
    });
  }

  protected cancelar(i: Inscripcion): void {
    if (!confirm(`¿Cancelar tu inscripcion a "${i.curso}"?`)) return;
    this.ocupado.set(i.id);
    this.matricula.cancelar(i.id).subscribe({
      next: (n) => { this.reemplazar(n); this.ocupado.set(null); this.toast.info('Inscripcion cancelada'); },
      error: (e) => { this.ocupado.set(null); this.toast.error(mensajeError(e)); },
    });
  }

  private reemplazar(n: Inscripcion): void {
    this.inscripciones.update((l) => l.map((x) => (x.id === n.id ? n : x)));
  }
}
