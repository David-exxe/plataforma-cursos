import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formatea fechas sin hora (yyyy-MM-dd) en hora local.
 * El DatePipe las interpreta como medianoche UTC y en Peru (UTC-5) mostraria el dia ANTERIOR.
 */
@Pipe({ name: 'fechaCurso' })
export class FechaCursoPipe implements PipeTransform {
  transform(valor: string | null | undefined, formato: 'larga' | 'corta' = 'larga'): string {
    if (!valor) return '';
    const [a, m, d] = valor.substring(0, 10).split('-').map(Number);
    if (!a || !m || !d) return valor;
    const fecha = new Date(a, m - 1, d);
    return formato === 'corta'
      ? fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : fecha.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
}
