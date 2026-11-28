import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  tipo: 'ok' | 'error' | 'info';
  texto: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguiente = 1;
  readonly toasts = signal<Toast[]>([]);

  ok(texto: string): void { this.mostrar('ok', texto); }
  error(texto: string): void { this.mostrar('error', texto, 7000); }
  info(texto: string): void { this.mostrar('info', texto); }

  cerrar(id: number): void {
    this.toasts.update((l) => l.filter((t) => t.id !== id));
  }

  private mostrar(tipo: Toast['tipo'], texto: string, ms = 4500): void {
    const id = this.siguiente++;
    this.toasts.update((l) => [...l, { id, tipo, texto }]);
    setTimeout(() => this.cerrar(id), ms);
  }
}
