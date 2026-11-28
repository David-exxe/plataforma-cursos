import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NotificacionesApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { Notificacion } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadge } from '../../shared/estado-badge';

@Component({
  selector: 'app-admin-notificaciones',
  imports: [FormsModule, DatePipe, EstadoBadge],
  template: `
    <div class="encabezado-pagina">
      <div><h1>Mensajes de WhatsApp</h1><p>notificaciones-service · ultimos 200 mensajes. Con WA_MODO=mock se registran pero no salen a Meta.</p></div>
      <select [(ngModel)]="estado" (ngModelChange)="cargar()" style="max-width: 220px" aria-label="Filtrar por estado">
        <option value="">Todos</option>
        <option value="PENDIENTE">Pendientes</option>
        <option value="ENVIADO">Enviados</option>
        <option value="ENTREGADO">Entregados</option>
        <option value="LEIDO">Leidos</option>
        <option value="FALLIDO">Fallidos</option>
      </select>
    </div>
    @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
    <div class="pila">
      @for (n of lista(); track n.id) {
        <article class="tarjeta mensaje">
          <div class="fila-entre">
            <div class="fila"><b>{{ n.tipo.replaceAll('_', ' ') }}</b><span class="suave chico">→ +{{ n.telefono }}</span></div>
            <div class="fila">
              <span class="chico suave">{{ n.creadoEn | date: 'dd/MM/yy HH:mm' }}</span>
              <app-estado [estado]="n.estado" />
              @if (n.estado === 'FALLIDO' || n.estado === 'PENDIENTE') {
                <button class="btn btn-chico" (click)="reintentar(n)">Reintentar</button>
              }
            </div>
          </div>
          <pre class="texto">{{ n.mensaje }}</pre>
          @if (n.error) { <div class="chico" style="color: var(--error)">Error: {{ n.error }}</div> }
        </article>
      } @empty {
        <div class="vacio tarjeta">{{ cargando() ? 'Cargando...' : 'No hay mensajes' }}</div>
      }
    </div>
  `,
  styles: [`
    .mensaje { padding: 14px 16px; }
    .texto { white-space: pre-wrap; font-family: inherit; background: var(--superficie-2); border-radius: 10px; padding: 10px 12px; margin: 10px 0 0; font-size: .9rem; }
  `],
})
export class AdminNotificacionesPage implements OnInit {
  private readonly api = inject(NotificacionesApi);
  private readonly toast = inject(ToastService);
  protected readonly lista = signal<Notificacion[]>([]);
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

  protected reintentar(n: Notificacion): void {
    this.api.reintentar(n.id).subscribe({
      next: () => { this.toast.info('Reintento enviado'); setTimeout(() => this.cargar(), 1500); },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }
}
