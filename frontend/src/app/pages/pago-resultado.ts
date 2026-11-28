import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, exhaustMap, forkJoin, of, take, timer } from 'rxjs';
import { ComprobantesApi, MatriculaApi, PagosApi } from '../core/api';
import { Comprobante, Inscripcion, Pago } from '../core/models';

type EstadoPaso = 'hecho' | 'activo' | 'fallo' | 'espera';

/**
 * Pagina de retorno de Mercado Pago (back_urls). Muestra en vivo como viaja el pago
 * entre microservicios: pagos -> (RabbitMQ) -> matricula y comprobantes.
 * Consulta cada 2,5 s (sin solapar rondas) hasta que todo termina (max. ~2 min).
 */
@Component({
  selector: 'app-pago-resultado',
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="contenedor pagina">
      <div class="tarjeta caja">
        <div class="centro">
          <div class="icono" [class]="'icono ' + resumen().clase">{{ resumen().icono }}</div>
          <h1>{{ resumen().titulo }}</h1>
          <p class="suave">{{ resumen().texto }}</p>
          @if (pago(); as p) {
            <p><b>{{ p.curso }}</b> · {{ p.monto | currency: p.moneda : 'symbol-narrow' : '1.2-2' }}</p>
          }
        </div>

        <h3 class="mt">Recorrido de tu pago entre microservicios</h3>
        <ol class="pasos mt">
          <li [class]="pasoPago()">
            <span class="punto">{{ marca(pasoPago(), 1) }}</span>
            <div>
              <div class="servicio">pagos-service · Mercado Pago</div>
              <b>Pago {{ pago()?.estado === 'APROBADO' ? 'aprobado' : pago()?.estado === 'RECHAZADO' ? 'rechazado' : 'en verificacion' }}</b>
              <div class="chico suave">
                @if (pago()?.mpPaymentId) { Operacion N.° {{ pago()?.mpPaymentId }} · }
                Se valida la firma del webhook y se consulta el pago real a Mercado Pago.
              </div>
            </div>
          </li>
          <li [class]="pasoMatricula()">
            <span class="punto">{{ marca(pasoMatricula(), 2) }}</span>
            <div>
              <div class="servicio">matricula-service · evento pago.aprobado</div>
              <b>Matricula {{ inscripcion()?.estado === 'PAGADA' ? 'confirmada' : 'pendiente' }}</b>
              <div class="chico suave">Recibe el evento por RabbitMQ, confirma tu cupo y te envia la invitacion por correo.</div>
            </div>
          </li>
          <li [class]="pasoComprobante()">
            <span class="punto">{{ marca(pasoComprobante(), 3) }}</span>
            <div>
              <div class="servicio">comprobantes-service · evento pago.aprobado</div>
              <b>
                @switch (comprobante()?.estadoEnvio) {
                  @case ('ENVIADO') { Comprobante {{ comprobante()?.numero }} enviado a tu correo }
                  @case ('ERROR') { Comprobante {{ comprobante()?.numero }} generado; reintentando el envio del correo }
                  @case ('FALLIDO') { Comprobante {{ comprobante()?.numero }} generado; el correo fallo (puedes descargarlo) }
                  @default { Generando comprobante PDF }
                }
              </b>
              <div class="chico suave">Genera el PDF y lo envia por correo con reintentos automaticos.</div>
            </div>
          </li>
          <li [class]="pasoComprobante() === 'hecho' ? 'hecho' : 'espera'">
            <span class="punto">{{ pasoComprobante() === 'hecho' ? '✓' : '4' }}</span>
            <div>
              <div class="servicio">notificaciones-service · WhatsApp</div>
              <b>Aviso por WhatsApp</b>
              <div class="chico suave">Recibe los mismos eventos y te escribe en cada momento importante.</div>
            </div>
          </li>
        </ol>

        @if (sigueConsultando()) {
          <p class="chico suave centro"><span class="girando"></span> Actualizando en vivo...</p>
        }
        <div class="fila mt" style="justify-content: center">
          <a routerLink="/mis-inscripciones" class="btn btn-primario">Ir a mis cursos</a>
          @if (comprobante()) { <a routerLink="/mis-comprobantes" class="btn">Ver comprobante</a> }
          @if (pago()?.estado === 'RECHAZADO' && pago()?.linkPago) { <a [href]="pago()?.linkPago" class="btn">Intentar de nuevo</a> }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .caja { max-width: 640px; margin: 10px auto; padding: 28px; }
    .icono { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-size: 1.9rem; margin: 0 auto 10px; background: var(--superficie-2); }
    .icono.ok { background: var(--ok-suave); color: var(--ok); }
    .icono.error { background: var(--error-suave); color: var(--error); }
    .icono.info { background: var(--info-suave); color: var(--info); }
  `],
})
export class PagoResultadoPage implements OnInit {
  readonly inscripcionId = input<string>('', { alias: 'inscripcion' });
  readonly estadoRetorno = input<string>('', { alias: 'estado' });
  private readonly pagos = inject(PagosApi);
  private readonly matricula = inject(MatriculaApi);
  private readonly comprobantes = inject(ComprobantesApi);

  protected readonly pago = signal<Pago | null>(null);
  protected readonly inscripcion = signal<Inscripcion | null>(null);
  protected readonly comprobante = signal<Comprobante | null>(null);
  protected readonly sigueConsultando = signal(true);
  private readonly destroyRef = inject(DestroyRef);
  private sondeo?: Subscription;

  protected readonly pasoPago = computed<EstadoPaso>(() => {
    const e = this.pago()?.estado;
    return e === 'APROBADO' ? 'hecho' : e === 'RECHAZADO' ? 'fallo' : 'activo';
  });
  protected readonly pasoMatricula = computed<EstadoPaso>(() =>
    this.inscripcion()?.estado === 'PAGADA' ? 'hecho' : this.pasoPago() === 'hecho' ? 'activo' : 'espera');
  protected readonly pasoComprobante = computed<EstadoPaso>(() => {
    const c = this.comprobante();
    if (c?.estadoEnvio === 'ENVIADO') return 'hecho';
    if (c?.estadoEnvio === 'FALLIDO') return 'fallo';
    return this.pasoPago() === 'hecho' ? 'activo' : 'espera';
  });

  protected readonly resumen = computed(() => {
    if (this.pasoPago() === 'fallo') {
      return { icono: '✕', clase: 'error', titulo: 'Pago rechazado', texto: 'Tu pago no fue aprobado. Puedes intentarlo con otro medio de pago.' };
    }
    if (this.pasoPago() === 'hecho') {
      return { icono: '✓', clase: 'ok', titulo: '¡Pago aprobado!', texto: 'Tu matricula se confirma automaticamente. Mira el recorrido en vivo.' };
    }
    if (this.estadoRetorno() === 'pendiente') {
      return { icono: '⏳', clase: 'info', titulo: 'Pago pendiente', texto: 'Mercado Pago aun esta procesando tu pago (por ejemplo, pago en efectivo).' };
    }
    return { icono: '⏳', clase: 'info', titulo: 'Verificando tu pago', texto: 'Estamos esperando la confirmacion de Mercado Pago.' };
  });

  ngOnInit(): void {
    const id = this.inscripcionId();
    if (!id) {
      this.sigueConsultando.set(false);
      return;
    }
    // exhaustMap: mientras una ronda de consultas no termina, no se lanza otra
    // (evita que las peticiones se apilen si Render esta despertando).
    // Si una consulta falla se conserva el ultimo valor conocido.
    this.sondeo = timer(0, 2500)
      .pipe(
        take(48), // ~2 min
        exhaustMap(() => forkJoin({
          pago: this.pagos.estado(id).pipe(catchError(() => of(null))),
          inscripcion: this.matricula.inscripcion(id).pipe(catchError(() => of(null))),
          comprobantes: this.comprobantes.mios().pipe(catchError(() => of(null))),
        })),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (r) => {
          if (r.pago) this.pago.set(r.pago);
          if (r.inscripcion) this.inscripcion.set(r.inscripcion);
          if (r.comprobantes) this.comprobante.set(r.comprobantes.find((c) => c.inscripcionId === Number(id)) ?? null);
          if (this.terminado()) this.detener();
        },
        complete: () => this.sigueConsultando.set(false),
      });
  }

  protected marca(estado: EstadoPaso, n: number): string {
    return estado === 'hecho' ? '✓' : estado === 'fallo' ? '!' : String(n);
  }

  private terminado(): boolean {
    return this.pasoPago() === 'fallo'
      || (this.pasoMatricula() === 'hecho' && (this.pasoComprobante() === 'hecho' || this.pasoComprobante() === 'fallo'));
  }

  private detener(): void {
    this.sigueConsultando.set(false);
    this.sondeo?.unsubscribe();
  }
}
