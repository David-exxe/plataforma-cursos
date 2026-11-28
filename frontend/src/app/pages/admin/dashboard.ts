import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ComprobantesApi, MatriculaApi, NotificacionesApi, PagosApi, SistemaApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { Comprobante, EstadoSistema, Inscripcion, Notificacion, Pago } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadge } from '../../shared/estado-badge';
import { contar } from '../../shared/util';

/** Un bloque de datos que viene de UN microservicio, con su propio estado de carga/error. */
class Fuente<T> {
  readonly datos = signal<T | null>(null);
  readonly error = signal<string | null>(null);
  readonly cargando = signal(true);

  cargar(obs: Observable<T>): void {
    this.cargando.set(true);
    this.error.set(null);
    obs.subscribe({
      next: (d) => { this.datos.set(d); this.cargando.set(false); },
      error: (e) => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }
}

interface Barra { nombre: string; partes: { valor: number; color: string; titulo: string }[]; total: number; etiqueta: string; }

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, DecimalPipe, RouterLink, EstadoBadge],
  template: `
    <div class="encabezado-pagina">
      <div>
        <h1>Resumen</h1>
        <p>Cada bloque viene de un microservicio distinto y carga por separado: si uno falla, el resto se muestra igual.</p>
      </div>
      <div class="fila">
        <button class="btn" (click)="recordatorios()" [disabled]="ejecutando()">⏰ Enviar recordatorios de mañana</button>
        <button class="btn btn-primario" (click)="cargar()">Actualizar</button>
      </div>
    </div>

    <!-- KPIs -->
    <div class="grid grid-kpi">
      <div class="tarjeta kpi"><div class="etiqueta">Inscripciones</div>
        <div class="valor">{{ inscripciones.error() ? '—' : (inscripciones.datos()?.length ?? '…') }}</div><div class="chico suave">matricula</div></div>
      <div class="tarjeta kpi"><div class="etiqueta">Matriculas pagadas</div>
        <div class="valor ok">{{ inscripciones.error() ? '—' : (porEstadoInscripcion()['PAGADA'] ?? 0) }}</div><div class="chico suave">matricula</div></div>
      <div class="tarjeta kpi"><div class="etiqueta">Pendientes de pago</div>
        <div class="valor warn">{{ inscripciones.error() ? '—' : (porEstadoInscripcion()['PENDIENTE_PAGO'] ?? 0) }}</div><div class="chico suave">matricula</div></div>
      <div class="tarjeta kpi"><div class="etiqueta">Recaudado</div>
        <div class="valor">{{ pagos.error() ? '—' : (recaudado() | currency: 'PEN' : 'symbol-narrow' : '1.0-0') }}</div><div class="chico suave">pagos</div></div>
      <div class="tarjeta kpi"><div class="etiqueta">Comprobantes con problemas</div>
        <div class="valor" [class.error]="problemasComprobantes().length > 0">{{ comprobantes.error() ? '—' : problemasComprobantes().length }}</div><div class="chico suave">comprobantes</div></div>
      <div class="tarjeta kpi"><div class="etiqueta">WhatsApp enviados</div>
        <div class="valor">{{ notificaciones.error() ? '—' : whatsappOk() }}</div><div class="chico suave">notificaciones</div></div>
    </div>

    <div class="grid grid-2 mt">
      <!-- Inscripciones por curso -->
      <section class="tarjeta">
        <div class="fila-entre"><h3>Inscripciones por curso</h3><span class="chico suave">matricula-service</span></div>
        @if (inscripciones.error()) { <div class="alerta alerta-error chico">{{ inscripciones.error() }}</div> }
        @else if (inscripciones.cargando()) { <div class="esqueleto" style="height: 140px"></div> }
        @else {
          <div class="leyenda chico"><span><i style="background: var(--ok)"></i>Pagadas</span><span><i style="background: var(--warn)"></i>Pendientes</span><span><i style="background: var(--neutro)"></i>Vencidas/canceladas</span></div>
          <div class="barras mt">
            @for (b of barrasCursos(); track b.nombre) {
              <div class="fila-barra">
                <span class="nombre" [title]="b.nombre">{{ b.nombre }}</span>
                <div class="pista">
                  @for (p of b.partes; track p.titulo) {
                    <span [style.width.%]="b.total ? (p.valor / maxCursos()) * 100 : 0" [style.background]="p.color" [title]="p.titulo + ': ' + p.valor"></span>
                  }
                </div>
                <b>{{ b.etiqueta }}</b>
              </div>
            } @empty { <p class="suave">Sin inscripciones todavia.</p> }
          </div>
        }
      </section>

      <!-- Ingresos por curso -->
      <section class="tarjeta">
        <div class="fila-entre"><h3>Ingresos por curso</h3><span class="chico suave">pagos-service</span></div>
        @if (pagos.error()) { <div class="alerta alerta-error chico">{{ pagos.error() }}</div> }
        @else if (pagos.cargando()) { <div class="esqueleto" style="height: 140px"></div> }
        @else {
          <div class="barras mt">
            @for (b of barrasIngresos(); track b.nombre) {
              <div class="fila-barra">
                <span class="nombre" [title]="b.nombre">{{ b.nombre }}</span>
                <div class="pista"><span [style.width.%]="(b.total / maxIngresos()) * 100" style="background: var(--primario)"></span></div>
                <b>{{ b.total | currency: 'PEN' : 'symbol-narrow' : '1.0-0' }}</b>
              </div>
            } @empty { <p class="suave">Aun no hay pagos aprobados.</p> }
          </div>
          <div class="fila mt chico">
            @for (e of estadosPago(); track e[0]) { <app-estado [estado]="e[0]" /> <span>{{ e[1] }}</span> }
          </div>
        }
      </section>

      <!-- Comprobantes con problemas -->
      <section class="tarjeta">
        <div class="fila-entre"><h3>Comprobantes por revisar</h3><span class="chico suave">comprobantes-service</span></div>
        @if (comprobantes.error()) { <div class="alerta alerta-error chico">{{ comprobantes.error() }}</div> }
        @else if (comprobantes.cargando()) { <div class="esqueleto" style="height: 100px"></div> }
        @else {
          @for (c of problemasComprobantes().slice(0, 5); track c.id) {
            <div class="fila-entre item">
              <div><b>{{ c.numero }}</b> · {{ c.email }}<div class="chico suave recorte">{{ c.ultimoError }}</div></div>
              <app-estado [estado]="c.estadoEnvio" />
            </div>
          } @empty {
            <p class="suave">✔ Todos los comprobantes se enviaron correctamente ({{ comprobantes.datos()?.length ?? 0 }} en total).</p>
          }
          @if (problemasComprobantes().length) { <a routerLink="/admin/comprobantes" class="btn btn-chico mt">Revisar y reenviar</a> }
        }
      </section>

      <!-- WhatsApp por tipo -->
      <section class="tarjeta">
        <div class="fila-entre"><h3>Mensajes de WhatsApp por tipo</h3><span class="chico suave">notificaciones-service</span></div>
        @if (notificaciones.error()) { <div class="alerta alerta-error chico">{{ notificaciones.error() }}</div> }
        @else if (notificaciones.cargando()) { <div class="esqueleto" style="height: 140px"></div> }
        @else {
          <div class="barras mt">
            @for (b of barrasWhatsapp(); track b.nombre) {
              <div class="fila-barra">
                <span class="nombre">{{ b.nombre }}</span>
                <div class="pista"><span [style.width.%]="(b.total / maxWhatsapp()) * 100" style="background: #25d366"></span></div>
                <b>{{ b.total | number }}</b>
              </div>
            } @empty { <p class="suave">Aun no se enviaron mensajes.</p> }
          </div>
        }
      </section>
    </div>

    <!-- Salud -->
    <section class="tarjeta mt">
      <div class="fila-entre"><h3>Salud de los microservicios</h3><a routerLink="/estado" class="chico">Ver detalle →</a></div>
      @if (salud.error()) { <div class="alerta alerta-error chico">{{ salud.error() }}</div> }
      <div class="fila mt">
        @for (s of salud.datos()?.servicios ?? []; track s.id) {
          <span class="servicio-mini"><app-estado [estado]="s.estado" /> {{ s.nombre }} <small class="suave">{{ s.latenciaMs }} ms</small></span>
        }
      </div>
    </section>
  `,
  styles: [`
    .kpi .valor.ok { color: var(--ok); }
    .kpi .valor.warn { color: var(--warn); }
    .kpi .valor.error { color: var(--error); }
    .leyenda { display: flex; gap: 14px; flex-wrap: wrap; color: var(--texto-suave); }
    .leyenda i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; }
    .item { padding: 8px 0; border-bottom: 1px solid var(--borde); }
    .servicio-mini { display: inline-flex; gap: 6px; align-items: center; padding: 6px 10px; border: 1px solid var(--borde); border-radius: 10px; }
  `],
})
export class DashboardPage implements OnInit {
  private readonly matriculaApi = inject(MatriculaApi);
  private readonly pagosApi = inject(PagosApi);
  private readonly comprobantesApi = inject(ComprobantesApi);
  private readonly notificacionesApi = inject(NotificacionesApi);
  private readonly sistemaApi = inject(SistemaApi);
  private readonly toast = inject(ToastService);

  protected readonly inscripciones = new Fuente<Inscripcion[]>();
  protected readonly pagos = new Fuente<Pago[]>();
  protected readonly comprobantes = new Fuente<Comprobante[]>();
  protected readonly notificaciones = new Fuente<Notificacion[]>();
  protected readonly salud = new Fuente<EstadoSistema>();
  protected readonly ejecutando = signal(false);

  protected readonly porEstadoInscripcion = computed(() => contar(this.inscripciones.datos() ?? [], (i) => i.estado));

  protected readonly barrasCursos = computed<Barra[]>(() => {
    const grupos = new Map<string, Inscripcion[]>();
    for (const i of this.inscripciones.datos() ?? []) grupos.set(i.curso, [...(grupos.get(i.curso) ?? []), i]);
    return [...grupos.entries()].map(([nombre, l]) => {
      const pagadas = l.filter((i) => i.estado === 'PAGADA').length;
      const pendientes = l.filter((i) => i.estado === 'PENDIENTE_PAGO').length;
      const otras = l.length - pagadas - pendientes;
      return {
        nombre, total: l.length, etiqueta: `${pagadas}/${l.length}`,
        partes: [
          { valor: pagadas, color: 'var(--ok)', titulo: 'Pagadas' },
          { valor: pendientes, color: 'var(--warn)', titulo: 'Pendientes' },
          { valor: otras, color: 'var(--neutro)', titulo: 'Vencidas/canceladas' },
        ],
      };
    }).sort((a, b) => b.total - a.total);
  });
  protected readonly maxCursos = computed(() => Math.max(1, ...this.barrasCursos().map((b) => b.total)));

  protected readonly aprobados = computed(() => (this.pagos.datos() ?? []).filter((p) => p.estado === 'APROBADO'));
  protected readonly recaudado = computed(() => this.aprobados().reduce((s, p) => s + Number(p.monto), 0));
  protected readonly barrasIngresos = computed(() => {
    const m = new Map<string, number>();
    for (const p of this.aprobados()) m.set(p.curso, (m.get(p.curso) ?? 0) + Number(p.monto));
    return [...m.entries()].map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total);
  });
  protected readonly maxIngresos = computed(() => Math.max(1, ...this.barrasIngresos().map((b) => b.total)));
  protected readonly estadosPago = computed(() => Object.entries(contar(this.pagos.datos() ?? [], (p) => p.estado)));

  protected readonly problemasComprobantes = computed(() =>
    (this.comprobantes.datos() ?? []).filter((c) => c.estadoEnvio === 'ERROR' || c.estadoEnvio === 'FALLIDO'));

  protected readonly whatsappOk = computed(() =>
    (this.notificaciones.datos() ?? []).filter((n) => ['ENVIADO', 'ENTREGADO', 'LEIDO'].includes(n.estado)).length);
  protected readonly barrasWhatsapp = computed(() =>
    Object.entries(contar(this.notificaciones.datos() ?? [], (n) => n.tipo))
      .map(([nombre, total]) => ({ nombre: nombre.replace(/_/g, ' ').toLowerCase(), total }))
      .sort((a, b) => b.total - a.total));
  protected readonly maxWhatsapp = computed(() => Math.max(1, ...this.barrasWhatsapp().map((b) => b.total)));

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.inscripciones.cargar(this.matriculaApi.inscripcionesAdmin());
    this.pagos.cargar(this.pagosApi.admin());
    this.comprobantes.cargar(this.comprobantesApi.admin());
    this.notificaciones.cargar(this.notificacionesApi.admin());
    this.salud.cargar(this.sistemaApi.estado());
  }

  protected recordatorios(): void {
    this.ejecutando.set(true);
    this.matriculaApi.ejecutarRecordatorios().subscribe({
      next: (r) => {
        this.ejecutando.set(false);
        this.toast.ok(r.recordatoriosGenerados
          ? `${r.recordatoriosGenerados} recordatorio(s) en camino por WhatsApp`
          : 'No hay cursos pagados que empiecen mañana');
      },
      error: (e) => { this.ejecutando.set(false); this.toast.error(mensajeError(e)); },
    });
  }
}
