import { Component, computed, input } from '@angular/core';

const ETIQUETAS: Record<string, [string, string]> = {
  // inscripciones
  PENDIENTE_PAGO: ['Pendiente de pago', 'warn'],
  PAGADA: ['Confirmada', 'ok'],
  VENCIDA: ['Vencida', 'neutro'],
  CANCELADA: ['Cancelada', 'neutro'],
  // pagos
  PENDIENTE: ['Pendiente', 'warn'],
  EN_PROCESO: ['En proceso', 'info'],
  APROBADO: ['Aprobado', 'ok'],
  RECHAZADO: ['Rechazado', 'error'],
  REEMBOLSADO: ['Reembolsado', 'neutro'],
  // comprobantes / notificaciones
  ENVIADO: ['Enviado', 'ok'],
  ENTREGADO: ['Entregado', 'ok'],
  LEIDO: ['Leido', 'ok'],
  ERROR: ['Error (reintentando)', 'warn'],
  FALLIDO: ['Fallido', 'error'],
  // salud de servicios
  UP: ['Operativo', 'ok'],
  DOWN: ['Con fallas', 'error'],
  SIN_RESPUESTA: ['Sin respuesta', 'error'],
  // modalidad
  ONLINE: ['Online', 'info'],
  PRESENCIAL: ['Presencial', 'violeta'],
  // roles
  ADMIN: ['Administrador', 'violeta'],
  ESTUDIANTE: ['Estudiante', 'info'],
};

@Component({
  selector: 'app-estado',
  template: `<span [class]="'badge ' + clase()">{{ etiqueta() }}</span>`,
})
export class EstadoBadge {
  readonly estado = input<string | null | undefined>('');
  readonly etiqueta = computed(() => ETIQUETAS[this.estado() ?? '']?.[0] ?? (this.estado() || '-'));
  readonly clase = computed(() => ETIQUETAS[this.estado() ?? '']?.[1] ?? 'neutro');
}
