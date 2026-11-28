import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ComprobantesApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { Comprobante } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadge } from '../../shared/estado-badge';
import { descargarBlob } from '../../shared/util';

@Component({
  selector: 'app-admin-comprobantes',
  imports: [FormsModule, CurrencyPipe, DatePipe, EstadoBadge],
  template: `
    <div class="encabezado-pagina">
      <div>
        <h1>Comprobantes</h1>
        <p>comprobantes-service · Caso "Mercado Pago confirmo pero el correo no salio": filtra por Error/Fallido y reenvia.</p>
      </div>
      <select [(ngModel)]="estado" (ngModelChange)="cargar()" style="max-width: 220px" aria-label="Filtrar por estado de envio">
        <option value="">Todos</option>
        <option value="ENVIADO">Enviados</option>
        <option value="PENDIENTE">Pendientes</option>
        <option value="ERROR">Error (reintentando)</option>
        <option value="FALLIDO">Fallidos</option>
      </select>
    </div>
    @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
    <div class="tarjeta sin-padding tabla-scroll">
      <table>
        <thead><tr><th>Numero</th><th>Estudiante</th><th>Curso</th><th class="num">Total</th><th>Emitido</th><th>Envio</th><th>Ultimo error</th><th></th></tr></thead>
        <tbody>
          @for (c of lista(); track c.id) {
            <tr>
              <td><b>{{ c.numero }}</b></td>
              <td>{{ c.estudiante }}<div class="chico suave">{{ c.email }}</div></td>
              <td>{{ c.curso }}</td>
              <td class="num">{{ c.monto | currency: c.moneda : 'symbol-narrow' : '1.2-2' }}</td>
              <td>{{ c.fechaEmision | date: 'dd/MM/yy HH:mm' }}</td>
              <td><app-estado [estado]="c.estadoEnvio" /><div class="chico suave">{{ c.intentosEnvio }} intento(s)</div></td>
              <td class="chico recorte" [title]="c.ultimoError || ''">{{ c.ultimoError || '—' }}</td>
              <td class="fila">
                <button class="btn btn-chico" (click)="pdf(c)">PDF</button>
                <button class="btn btn-chico btn-primario" [disabled]="ocupado() === c.id" (click)="reenviar(c)">Reenviar</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="vacio">{{ cargando() ? 'Cargando...' : 'Sin resultados' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminComprobantesPage implements OnInit {
  private readonly api = inject(ComprobantesApi);
  private readonly toast = inject(ToastService);
  protected readonly lista = signal<Comprobante[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly ocupado = signal<number | null>(null);
  protected estado = '';

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.admin(this.estado || null).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.lista.set([]); this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  protected reenviar(c: Comprobante): void {
    this.ocupado.set(c.id);
    this.api.reenviar(c.id).subscribe({
      next: (r) => {
        this.ocupado.set(null);
        this.lista.update((l) => l.map((x) => (x.id === c.id ? r.comprobante : x)));
        if (r.reenviado) this.toast.ok(`Comprobante ${c.numero} reenviado a ${c.email}`);
        else this.toast.error(`No se pudo enviar: ${r.comprobante.ultimoError ?? 'error de correo'}. Se reintentara automaticamente.`);
      },
      error: (e) => { this.ocupado.set(null); this.toast.error(mensajeError(e)); },
    });
  }

  protected pdf(c: Comprobante): void {
    this.api.pdf(c.id).subscribe({
      next: (b) => descargarBlob(b, `${c.numero}.pdf`),
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }
}
