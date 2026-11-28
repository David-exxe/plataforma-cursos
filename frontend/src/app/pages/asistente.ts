import { DatePipe } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NotificacionesApi } from '../core/api';
import { AuthService } from '../core/auth.service';
import { mensajeError } from '../core/errores';
import { MensajeChat } from '../core/models';
import { textoWhatsAppAHtml } from '../shared/util';

/**
 * Chat con el bot de notificaciones-service. Es el MISMO bot que responde por WhatsApp:
 * aqui el estudiante se identifica con el telefono de su JWT.
 */
@Component({
  selector: 'app-asistente',
  imports: [FormsModule, DatePipe],
  template: `
    <div class="contenedor pagina">
      <div class="encabezado-pagina">
        <div>
          <h1>Asistente virtual</h1>
          <p>El mismo bot que te atiende por WhatsApp (+{{ auth.usuario()?.telefono }}). Responde al instante, a cualquier hora.</p>
        </div>
      </div>

      <div class="chat tarjeta sin-padding">
        <div class="cabecera">
          <span class="avatar">🤖</span>
          <div><b>Asistente Academia+</b><div class="chico">
            @if (escribiendo()) { escribiendo... } @else { en linea }
          </div></div>
        </div>

        <div class="mensajes" #lista>
          @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
          @for (m of mensajes(); track $index) {
            <div class="burbuja" [class.mia]="m.autor === 'YO'">
              <div [innerHTML]="html(m.texto)"></div>
              <span class="hora">{{ m.fecha | date: 'HH:mm' }}</span>
            </div>
          } @empty {
            <div class="vacio">Escribe <b>hola</b> o elige una opcion de abajo para empezar.</div>
          }
          @if (escribiendo()) { <div class="burbuja"><span class="girando"></span></div> }
        </div>

        <div class="rapidas">
          @for (o of opciones; track o.valor) {
            <button class="btn btn-chico" [disabled]="escribiendo()" (click)="enviar(o.valor)">{{ o.texto }}</button>
          }
        </div>

        <form class="entrada" (ngSubmit)="enviar(texto)">
          <input name="texto" placeholder="Escribe tu consulta..." maxlength="500" autocomplete="off" [(ngModel)]="texto" aria-label="Mensaje">
          <button class="btn btn-primario" [disabled]="!texto.trim() || escribiendo()">Enviar</button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .chat { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; height: min(72vh, 680px); }
    .cabecera { display: flex; gap: 12px; align-items: center; padding: 12px 16px; background: #075e54; color: #fff; }
    .avatar { width: 38px; height: 38px; border-radius: 50%; background: #fff; display: grid; place-items: center; font-size: 1.2rem; }
    .mensajes { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 8px; background: var(--superficie-2); }
    .burbuja { max-width: 82%; align-self: flex-start; background: var(--superficie); padding: 9px 12px 18px; border-radius: 12px 12px 12px 4px; box-shadow: 0 1px 1px rgba(0,0,0,.08); position: relative; word-break: break-word; }
    .burbuja.mia { align-self: flex-end; background: #d9fdd3; color: #111b21; border-radius: 12px 12px 4px 12px; }
    .hora { position: absolute; right: 10px; bottom: 3px; font-size: .68rem; opacity: .6; }
    .rapidas { display: flex; gap: 6px; flex-wrap: wrap; padding: 10px 14px; border-top: 1px solid var(--borde); }
    .entrada { display: flex; gap: 8px; padding: 12px 14px; border-top: 1px solid var(--borde); }
  `],
})
export class AsistentePage implements OnInit, AfterViewChecked {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(NotificacionesApi);
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');

  protected readonly mensajes = signal<MensajeChat[]>([]);
  protected readonly escribiendo = signal(false);
  protected readonly error = signal<string | null>(null);
  protected texto = '';
  private ultimoTotal = -1;

  protected readonly opciones = [
    { valor: '1', texto: '📚 Cursos y precios' },
    { valor: '2', texto: '💳 Estado de mi pago' },
    { valor: '3', texto: '🗓️ Horario y enlace' },
    { valor: '4', texto: '📄 Reenviar comprobante' },
    { valor: '5', texto: '🙋 Hablar con un asesor' },
  ];

  ngOnInit(): void {
    this.api.historialBot().subscribe({
      next: (l) => this.mensajes.set(l),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  ngAfterViewChecked(): void {
    const total = this.mensajes().length + (this.escribiendo() ? 1 : 0);
    const el = this.lista()?.nativeElement;
    if (el && total !== this.ultimoTotal) {
      this.ultimoTotal = total;
      el.scrollTop = el.scrollHeight;
    }
  }

  protected html(texto: string): string {
    return textoWhatsAppAHtml(texto);
  }

  protected enviar(texto: string): void {
    const t = texto.trim();
    if (!t || this.escribiendo()) return;
    this.texto = '';
    this.error.set(null);
    this.mensajes.update((l) => [...l, { autor: 'YO', texto: t, fecha: new Date().toISOString() }]);
    this.escribiendo.set(true);
    this.api.enviarAlBot(t).subscribe({
      next: (r) => { this.mensajes.update((l) => [...l, r]); this.escribiendo.set(false); },
      error: (e) => { this.escribiendo.set(false); this.error.set(mensajeError(e)); },
    });
  }
}
