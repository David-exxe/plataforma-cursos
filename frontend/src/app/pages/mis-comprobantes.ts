import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ComprobantesApi } from '../core/api';
import { mensajeError } from '../core/errores';
import { Comprobante } from '../core/models';
import { ToastService } from '../core/toast.service';
import { EstadoBadge } from '../shared/estado-badge';
import { descargarBlob } from '../shared/util';

@Component({
  selector: 'app-mis-comprobantes',
  imports: [CurrencyPipe, DatePipe, EstadoBadge, RouterLink],
  template: `
    <div class="contenedor pagina">
      <div class="encabezado-pagina">
        <div>
          <h1>Mis comprobantes</h1>
          <p>Se generan solos cuando Mercado Pago confirma tu pago. Si el correo falla, igual puedes descargarlos aqui.</p>
        </div>
        <a routerLink="/asistente" class="btn">Pedir reenvio por el asistente</a>
      </div>

      @if (error()) { <div class="alerta alerta-error">{{ error() }} <button class="btn btn-chico" (click)="cargar()">Reintentar</button></div> }

      <div class="tarjeta sin-padding tabla-scroll">
        <table>
          <thead>
            <tr><th>Numero</th><th>Curso</th><th class="num">Total</th><th>Emitido</th><th>Envio por correo</th><th></th></tr>
          </thead>
          <tbody>
            @if (cargando()) {
              <tr><td colspan="6"><div class="esqueleto" style="height: 22px"></div></td></tr>
            }
            @for (c of comprobantes(); track c.id) {
              <tr>
                <td><b>{{ c.numero }}</b></td>
                <td>{{ c.curso }}</td>
                <td class="num">{{ c.monto | currency: c.moneda : 'symbol-narrow' : '1.2-2' }}</td>
                <td>{{ c.fechaEmision | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td><app-estado [estado]="c.estadoEnvio" /> <span class="chico suave">{{ c.email }}</span></td>
                <td><button class="btn btn-chico" [disabled]="descargando() === c.id" (click)="descargar(c)">⬇ PDF</button></td>
              </tr>
            } @empty {
              @if (!cargando()) {
                <tr><td colspan="6" class="vacio">Aun no tienes comprobantes. Aparecen aqui apenas se confirma un pago.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class MisComprobantesPage implements OnInit {
  private readonly api = inject(ComprobantesApi);
  private readonly toast = inject(ToastService);

  protected readonly comprobantes = signal<Comprobante[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly descargando = signal<number | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.mios().subscribe({
      next: (l) => { this.comprobantes.set(l); this.cargando.set(false); },
      error: (e) => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  protected descargar(c: Comprobante): void {
    this.descargando.set(c.id);
    this.api.pdf(c.id).subscribe({
      next: (b) => { descargarBlob(b, `${c.numero}.pdf`); this.descargando.set(null); },
      error: (e) => { this.descargando.set(null); this.toast.error(mensajeError(e)); },
    });
  }
}
