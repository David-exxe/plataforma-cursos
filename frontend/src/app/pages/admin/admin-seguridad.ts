import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SistemaApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { IpBloqueada } from '../../core/models';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-admin-seguridad',
  imports: [FormsModule],
  template: `
    <div class="encabezado-pagina">
      <div><h1>Seguridad</h1><p>api-gateway · bloqueo de IPs (manual y automatico).</p></div>
    </div>

    <div class="grid grid-2">
      <section class="tarjeta">
        <h3>Reglas activas</h3>
        <ul class="reglas chico">
          <li><b>Rate limit:</b> mas de 120 peticiones por minuto desde una IP → bloqueo 30 min (HTTP 429).</li>
          <li><b>Fuerza bruta:</b> 5 logins o codigos 2FA fallidos en 15 min → bloqueo 30 min (HTTP 403).</li>
          <li><b>Cuenta:</b> 5 contrasenas incorrectas → la cuenta se bloquea 15 min.</li>
          <li><b>Lista negra:</b> IPs fijas en la variable <code>IP_LISTA_NEGRA</code>.</li>
          <li><b>JWT + CORS:</b> el gateway valida firma, emisor, audiencia y expiracion; solo acepta el origen del frontend.</li>
        </ul>
        @if (miIp()) { <p class="chico">Tu IP vista por el gateway: <code>{{ miIp() }}</code></p> }
      </section>

      <section class="tarjeta">
        <h3>Bloquear una IP manualmente</h3>
        <form (ngSubmit)="bloquear()" #f="ngForm">
          <div class="grid-form">
            <div class="campo"><label>IP</label><input name="ip" required [(ngModel)]="ip" placeholder="203.0.113.10"></div>
            <div class="campo"><label>Minutos</label><input name="minutos" type="number" min="1" required [(ngModel)]="minutos"></div>
          </div>
          <div class="campo"><label>Motivo</label><input name="motivo" [(ngModel)]="motivo" placeholder="Actividad sospechosa"></div>
          <button class="btn btn-peligro" [disabled]="f.invalid">Bloquear</button>
        </form>
      </section>
    </div>

    @if (error()) { <div class="alerta alerta-error mt">{{ error() }}</div> }
    <div class="tarjeta sin-padding tabla-scroll mt">
      <table>
        <thead><tr><th>IP</th><th>Bloqueada hasta</th><th>Motivo</th><th></th></tr></thead>
        <tbody>
          @for (b of lista(); track b.ip) {
            <tr>
              <td><code>{{ b.ip }}</code></td>
              <td>{{ b.hasta === 'permanente' ? 'Permanente' : formatear(b.hasta) }}</td>
              <td>{{ b.motivo }}</td>
              <td>
                @if (b.hasta !== 'permanente') {
                  <button class="btn btn-chico" (click)="desbloquear(b.ip)">Desbloquear</button>
                } @else { <span class="chico suave">Quitar de IP_LISTA_NEGRA</span> }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="vacio">No hay IPs bloqueadas</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`.reglas { padding-left: 18px; display: flex; flex-direction: column; gap: 6px; }`],
})
export class AdminSeguridadPage implements OnInit {
  private readonly api = inject(SistemaApi);
  private readonly toast = inject(ToastService);
  protected readonly lista = signal<IpBloqueada[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly miIp = signal<string | null>(null);
  protected ip = '';
  protected minutos = 60;
  protected motivo = '';

  ngOnInit(): void {
    this.cargar();
    this.api.miIp().subscribe({ next: (r) => this.miIp.set(r.ip), error: () => undefined });
  }

  cargar(): void {
    this.api.ips().subscribe({
      next: (l) => { this.lista.set(l); this.error.set(null); },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected bloquear(): void {
    const ip = this.ip.trim();
    if (ip === this.miIp() && !confirm('Es tu propia IP: perderas acceso por ese tiempo. ¿Continuar?')) return;
    this.api.bloquear(ip, this.minutos, this.motivo || 'Bloqueo manual').subscribe({
      next: () => { this.toast.ok(`IP ${ip} bloqueada`); this.ip = ''; this.motivo = ''; this.cargar(); },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  protected desbloquear(ip: string): void {
    this.api.desbloquear(ip).subscribe({
      next: () => { this.toast.ok(`IP ${ip} desbloqueada`); this.cargar(); },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  protected formatear(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleString('es-PE');
  }
}
