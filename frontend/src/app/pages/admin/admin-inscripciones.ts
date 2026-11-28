import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatriculaApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { Inscripcion } from '../../core/models';
import { EstadoBadge } from '../../shared/estado-badge';
import { FechaCursoPipe } from '../../shared/fecha-curso.pipe';

@Component({
  selector: 'app-admin-inscripciones',
  imports: [FormsModule, CurrencyPipe, DatePipe, EstadoBadge, FechaCursoPipe],
  template: `
    <div class="encabezado-pagina">
      <div><h1>Inscripciones</h1><p>matricula-service · {{ lista().length }} registro(s)</p></div>
      <select [(ngModel)]="estado" (ngModelChange)="cargar()" style="max-width: 220px" aria-label="Filtrar por estado">
        <option value="">Todos los estados</option>
        <option value="PENDIENTE_PAGO">Pendiente de pago</option>
        <option value="PAGADA">Pagada</option>
        <option value="VENCIDA">Vencida</option>
        <option value="CANCELADA">Cancelada</option>
      </select>
    </div>
    @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
    <div class="tarjeta sin-padding tabla-scroll">
      <table>
        <thead><tr><th>#</th><th>Estudiante</th><th>Curso</th><th>Inicio</th><th class="num">Monto</th><th>Estado</th><th>Inscrito</th><th>Pagado</th></tr></thead>
        <tbody>
          @for (i of lista(); track i.id) {
            <tr>
              <td>{{ i.id }}</td>
              <td><b>{{ i.estudiante }}</b><div class="chico suave">{{ i.email }}</div></td>
              <td>{{ i.curso }}</td>
              <td>{{ i.fechaInicio | fechaCurso: 'corta' }}</td>
              <td class="num">{{ i.monto | currency: i.moneda : 'symbol-narrow' : '1.2-2' }}</td>
              <td><app-estado [estado]="i.estado" /></td>
              <td>{{ i.creadoEn | date: 'dd/MM/yy HH:mm' }}</td>
              <td>{{ i.fechaPago ? (i.fechaPago | date: 'dd/MM/yy HH:mm') : '—' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="vacio">{{ cargando() ? 'Cargando...' : 'Sin resultados' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminInscripcionesPage implements OnInit {
  private readonly api = inject(MatriculaApi);
  protected readonly lista = signal<Inscripcion[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected estado = '';

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.inscripcionesAdmin(this.estado || null).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.lista.set([]); this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }
}
