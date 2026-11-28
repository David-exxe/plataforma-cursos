import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatriculaApi, PagosApi } from '../core/api';
import { mensajeError } from '../core/errores';
import { Inscripcion } from '../core/models';

/**
 * Pasarela de PRUEBA (MP_MODO=mock). Reemplaza al checkout de Mercado Pago mientras no hay credenciales.
 * El boton llama a pagos-service, que procesa el resultado con el MISMO codigo que un webhook real.
 */
@Component({
  selector: 'app-pago-simulado',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <div class="contenedor pagina">
      <div class="tarjeta caja">
        <div class="alerta alerta-warn chico">
          <b>Modo simulacion.</b> Esta pantalla reemplaza al checkout de Mercado Pago mientras el backend
          corre con <code>MP_MODO=mock</code>. No se cobra dinero real.
        </div>
        @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
        @if (inscripcion(); as i) {
          <span class="suave chico">Estas pagando</span>
          <h2>{{ i.curso }}</h2>
          <div class="total">{{ i.monto | currency: i.moneda : 'symbol-narrow' : '1.2-2' }}</div>
          @if (i.estado !== 'PENDIENTE_PAGO') {
            <div class="alerta alerta-info">Esta inscripcion ya esta en estado {{ i.estado }}.</div>
            <a routerLink="/mis-inscripciones" class="btn btn-bloque">Volver a mis cursos</a>
          } @else {
            <div class="tarjeta-falsa">
              <div class="chico">Tarjeta de prueba</div>
              <div class="numero">4509 •••• •••• 3704</div>
              <div class="fila-entre chico"><span>APRO TEST</span><span>11/30</span></div>
            </div>
            <div class="pila">
              <button class="btn btn-ok btn-bloque" [disabled]="procesando()" (click)="pagar('approved')">Simular pago APROBADO</button>
              <button class="btn btn-peligro btn-bloque" [disabled]="procesando()" (click)="pagar('rejected')">Simular pago RECHAZADO</button>
            </div>
          }
        } @else if (!error()) {
          <div class="esqueleto" style="height: 220px"></div>
        }
      </div>
    </div>
  `,
  styles: [`
    .caja { max-width: 460px; margin: 10px auto; padding: 26px; }
    .total { font-size: 2rem; font-weight: 800; margin-bottom: 18px; }
    .tarjeta-falsa { background: linear-gradient(135deg, #1e293b, #4338ca); color: #fff; border-radius: 14px; padding: 18px; margin-bottom: 18px; }
    .numero { font-size: 1.25rem; letter-spacing: .12em; margin: 14px 0; font-variant-numeric: tabular-nums; }
  `],
})
export class PagoSimuladoPage implements OnInit {
  readonly inscripcionId = input<string>('', { alias: 'inscripcion' });
  private readonly matricula = inject(MatriculaApi);
  private readonly pagos = inject(PagosApi);
  private readonly router = inject(Router);

  protected readonly inscripcion = signal<Inscripcion | null>(null);
  protected readonly procesando = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.inscripcionId()) {
      this.error.set('Falta el numero de inscripcion.');
      return;
    }
    this.matricula.inscripcion(this.inscripcionId()).subscribe({
      next: (i) => this.inscripcion.set(i),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected pagar(resultado: 'approved' | 'rejected'): void {
    this.procesando.set(true);
    this.pagos.simular(this.inscripcionId(), resultado).subscribe({
      next: () => this.router.navigate(['/pago/resultado'], {
        queryParams: { estado: resultado === 'approved' ? 'aprobado' : 'rechazado', inscripcion: this.inscripcionId() },
      }),
      error: (e) => { this.procesando.set(false); this.error.set(mensajeError(e)); },
    });
  }
}
