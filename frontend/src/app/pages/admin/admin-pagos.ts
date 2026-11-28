import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PagosApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { Pago } from '../../core/models';
import { EstadoBadge } from '../../shared/estado-badge';

@Component({
  selector: 'app-admin-pagos',
  imports: [FormsModule, CurrencyPipe, DatePipe, EstadoBadge],
  template: `
    <div class="encabezado-pagina">
      <div><h1>Pagos</h1><p>pagos-service · Mercado Pago · {{ lista().length }} registro(s)</p></div>
      <select [(ngModel)]="estado" (ngModelChange)="cargar()" style="max-width: 220px" aria-label="Filtrar por estado">
        <option value="">Todos los estados</option>
        <option value="PENDIENTE">Pendiente</option>
        <option value="EN_PROCESO">En proceso</option>
        <option value="APROBADO">Aprobado</option>
        <option value="RECHAZADO">Rechazado</option>
        <option value="REEMBOLSADO">Reembolsado</option>
      </select>
    </div>
    @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
    <div class="tarjeta sin-padding tabla-scroll">
      <table>
        <thead><tr><th>Inscripcion</th><th>Curso</th><th class="num">Monto</th><th>Estado</th><th>Detalle MP</th><th>Medio</th><th>N.° operacion</th><th>Aprobado</th></tr></thead>
        <tbody>
          @for (p of lista(); track p.pagoId) {
            <tr>
              <td>#{{ p.inscripcionId }}</td>
              <td>{{ p.curso }}</td>
              <td class="num">{{ p.monto | currency: p.moneda : 'symbol-narrow' : '1.2-2' }}</td>
              <td><app-estado [estado]="p.estado" /></td>
              <td class="chico">{{ p.estadoDetalle || '—' }}</td>
              <td>{{ p.metodoPago || '—' }}</td>
              <td class="chico">{{ p.mpPaymentId || '—' }}</td>
              <td>{{ p.fechaAprobacion ? (p.fechaAprobacion | date: 'dd/MM/yy HH:mm') : '—' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="vacio">{{ cargando() ? 'Cargando...' : 'Sin resultados' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminPagosPage implements OnInit {
  private readonly api = inject(PagosApi);
  protected readonly lista = signal<Pago[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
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
}
