import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { SistemaApi } from '../core/api';
import { mensajeError } from '../core/errores';
import { EstadoSistema, ServicioEstado } from '../core/models';
import { EstadoBadge } from '../shared/estado-badge';

/**
 * Tablero de salud de la arquitectura. Consulta GET /api/estado del gateway cada 15 s.
 * Sirve para demostrar que los microservicios son independientes: si uno cae,
 * su tarjeta se pone en rojo y el resto sigue operativo.
 */
@Component({
  selector: 'app-estado-sistema',
  imports: [DatePipe, EstadoBadge],
  template: `
    <div class="contenedor pagina">
      <div class="encabezado-pagina">
        <div>
          <h1>Estado del sistema</h1>
          <p>Salud de cada microservicio en tiempo real (se actualiza cada 15 s).</p>
        </div>
        <button class="btn" [disabled]="cargando()" (click)="consultar()">
          @if (cargando()) { <span class="girando"></span> } Actualizar
        </button>
      </div>

      @if (errorGateway()) {
        <div class="alerta alerta-error">
          <b>El API Gateway no responde.</b> {{ errorGateway() }}
          Es la unica puerta de entrada, asi que sin el ningun servicio es accesible desde la web
          (aunque internamente siguen procesando los eventos que tengan en cola).
        </div>
      }

      @if (estado(); as e) {
        <div class="resumen tarjeta" [class.todo-ok]="e.serviciosArriba === e.serviciosTotal">
          <div class="grande">{{ e.serviciosArriba }}/{{ e.serviciosTotal }}</div>
          <div>
            <b>{{ e.serviciosArriba === e.serviciosTotal ? 'Todos los servicios operativos' : 'Hay servicios con problemas' }}</b>
            <div class="chico suave">Ultima consulta: {{ e.consultadoEn | date: 'HH:mm:ss' }}
              @if (miIp()) { · Tu IP vista por el gateway: <code>{{ miIp() }}</code> }
            </div>
          </div>
        </div>
      }

      <!-- Diagrama de arquitectura coloreado segun el estado -->
      <section class="tarjeta mt">
        <h2>Arquitectura</h2>
        <div class="diagrama">
          <div class="nodo cliente">🖥️ Angular<small>frontend</small></div>
          <div class="flecha">↓ HTTPS + JWT</div>
          <div class="nodo gateway" [class.caido]="!!errorGateway()">🛡️ API Gateway<small>JWT · CORS · bloqueo IPs · circuit breaker</small></div>
          <div class="flecha">↓ enruta a cada servicio</div>
          <div class="servicios">
            @for (s of servicios(); track s.id) {
              <div class="nodo" [class.ok]="s.estado === 'UP'" [class.caido]="s.estado !== 'UP'">
                {{ icono(s.id) }} {{ s.nombre }}<small>{{ s.descripcion }}</small>
              </div>
            } @empty {
              @for (n of ['Matricula', 'Pagos', 'Notificaciones', 'Comprobantes']; track n) { <div class="nodo esqueleto">{{ n }}</div> }
            }
          </div>
          <div class="flecha">↕ eventos asincronos</div>
          <div class="infra">
            <div class="nodo" [class.caido]="componenteCaido('rabbit')">🐇 RabbitMQ<small>cursos.eventos + colas DLQ</small></div>
            <div class="nodo" [class.caido]="componenteCaido('db')">🐘 PostgreSQL / Neon<small>una base por servicio</small></div>
          </div>
        </div>
      </section>

      <div class="grid grid-2 mt">
        @for (s of servicios(); track s.id) {
          <article class="tarjeta servicio" [class.caido]="s.estado !== 'UP'">
            <div class="fila-entre">
              <h3>{{ icono(s.id) }} {{ s.nombre }}</h3>
              <app-estado [estado]="s.estado" />
            </div>
            <p class="suave chico">{{ s.descripcion }}</p>
            <div class="fila chico">
              <span>Latencia: <b>{{ s.latenciaMs }} ms</b></span>
              @for (c of componentes(s); track c[0]) {
                <span class="badge" [class.ok]="c[1] === 'UP'" [class.error]="c[1] !== 'UP'">{{ nombreComponente(c[0]) }}: {{ c[1] }}</span>
              }
            </div>
            @if (s.estado === 'SIN_RESPUESTA') {
              <p class="chico mt">No respondio ({{ s.motivo }}). En Render (plan free) puede estar <b>despertando</b>: espera ~1 min y actualiza.
                Mientras tanto, los mensajes dirigidos a este servicio esperan en RabbitMQ y nada se pierde.</p>
            } @else if (s.estado === 'DOWN') {
              <p class="chico mt">El servicio responde pero una de sus dependencias falla (ver componentes en rojo).</p>
            }
          </article>
        }
      </div>

      <section class="tarjeta mt">
        <h2>¿Que pasa si un servicio se cae?</h2>
        <ul class="explicacion">
          <li><b>Pagos caido:</b> te puedes inscribir igual (el link de pago se genera despues). Mercado Pago reintenta sus avisos y la conciliacion recupera los pagos.</li>
          <li><b>Notificaciones caido:</b> los mensajes de WhatsApp esperan en su cola de RabbitMQ y salen cuando vuelve.</li>
          <li><b>Comprobantes caido:</b> el pago y la matricula ya estan confirmados; el comprobante se genera al volver el servicio.</li>
          <li><b>Matricula caido:</b> no hay login ni catalogo, pero pagos sigue recibiendo webhooks y comprobantes sigue enviando correos.</li>
          <li>El gateway usa un <b>circuit breaker por servicio</b>: si uno falla repetidamente, responde al instante con un mensaje claro en vez de dejar la pagina colgada.</li>
        </ul>
      </section>
    </div>
  `,
  styles: [`
    .resumen { display: flex; gap: 18px; align-items: center; border-left: 6px solid var(--error); }
    .resumen.todo-ok { border-left-color: var(--ok); }
    .grande { font-size: 2.4rem; font-weight: 800; font-variant-numeric: tabular-nums; }
    .diagrama { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .servicios { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; width: 100%; }
    .infra { display: grid; grid-template-columns: repeat(2, minmax(0, 260px)); gap: 10px; justify-content: center; width: 100%; }
    @media (max-width: 760px) { .servicios { grid-template-columns: repeat(2, 1fr); } }
    .nodo { border: 2px solid var(--borde); border-radius: 12px; padding: 10px 12px; text-align: center; font-weight: 700; background: var(--superficie); min-width: 0; }
    .nodo small { display: block; font-weight: 400; color: var(--texto-suave); font-size: .75rem; }
    .nodo.cliente, .nodo.gateway { min-width: 240px; }
    .nodo.gateway { border-color: var(--primario); }
    .nodo.ok { border-color: var(--ok); background: var(--ok-suave); }
    .nodo.caido { border-color: var(--error); background: var(--error-suave); }
    .flecha { color: var(--texto-suave); font-size: .8rem; }
    .servicio.caido { border-color: var(--error); }
    .explicacion { padding-left: 18px; margin: 0; display: flex; flex-direction: column; gap: 6px; }
  `],
})
export class EstadoSistemaPage implements OnInit, OnDestroy {
  private readonly api = inject(SistemaApi);

  protected readonly estado = signal<EstadoSistema | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorGateway = signal<string | null>(null);
  protected readonly miIp = signal<string | null>(null);
  protected readonly servicios = computed(() => this.estado()?.servicios ?? []);
  private temporizador?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.consultar();
    this.api.miIp().subscribe({ next: (r) => this.miIp.set(r.ip), error: () => undefined });
    this.temporizador = setInterval(() => this.consultar(), 15000);
  }

  ngOnDestroy(): void {
    clearInterval(this.temporizador);
  }

  consultar(): void {
    this.cargando.set(true);
    this.api.estado().subscribe({
      next: (e) => { this.estado.set(e); this.errorGateway.set(null); this.cargando.set(false); },
      error: (err) => { this.errorGateway.set(mensajeError(err)); this.estado.set(null); this.cargando.set(false); },
    });
  }

  protected componentes(s: ServicioEstado): [string, string][] {
    return Object.entries(s.componentes ?? {});
  }

  /** true si algun servicio reporta ese componente (db, rabbit) caido. */
  protected componenteCaido(nombre: string): boolean {
    return this.servicios().some((s) => s.componentes?.[nombre] && s.componentes[nombre] !== 'UP');
  }

  protected nombreComponente(c: string): string {
    return ({ db: 'Base de datos', rabbit: 'RabbitMQ', diskSpace: 'Disco', ssl: 'SSL' } as Record<string, string>)[c] ?? c;
  }

  protected icono(id: string): string {
    return ({ matricula: '🎓', pagos: '💳', notificaciones: '💬', comprobantes: '📄' } as Record<string, string>)[id] ?? '⚙️';
  }
}
