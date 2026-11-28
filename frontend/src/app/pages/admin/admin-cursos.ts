import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatriculaApi } from '../../core/api';
import { mensajeError } from '../../core/errores';
import { Curso, CursoRequest } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadge } from '../../shared/estado-badge';
import { FechaCursoPipe } from '../../shared/fecha-curso.pipe';

function vacio(): CursoRequest {
  const manana = new Date(Date.now() + 86_400_000);
  const iso = `${manana.getFullYear()}-${String(manana.getMonth() + 1).padStart(2, '0')}-${String(manana.getDate()).padStart(2, '0')}`;
  return { codigo: '', nombre: '', descripcion: '', modalidad: 'ONLINE', precio: 100, moneda: 'PEN', fechaInicio: iso, horario: '', ubicacion: '', cupos: 20, activo: true };
}

@Component({
  selector: 'app-admin-cursos',
  imports: [FormsModule, CurrencyPipe, EstadoBadge, FechaCursoPipe],
  template: `
    <div class="encabezado-pagina">
      <div><h1>Cursos</h1><p>Catalogo (matricula-service). Los cambios se ven al instante en la web.</p></div>
      <button class="btn btn-primario" (click)="nuevo()">+ Nuevo curso</button>
    </div>

    @if (form(); as f) {
      <section class="tarjeta mb">
        <h2>{{ editandoId() ? 'Editar curso' : 'Nuevo curso' }}</h2>
        @if (errorForm()) { <div class="alerta alerta-error">{{ errorForm() }}</div> }
        <form (ngSubmit)="guardar()" #frm="ngForm">
          <div class="grid-form">
            <div class="campo"><label>Codigo</label><input name="codigo" required maxlength="30" [(ngModel)]="f.codigo" placeholder="SPR-02"></div>
            <div class="campo"><label>Nombre</label><input name="nombre" required maxlength="150" [(ngModel)]="f.nombre"></div>
            <div class="campo"><label>Modalidad</label>
              <select name="modalidad" [(ngModel)]="f.modalidad"><option value="ONLINE">Online</option><option value="PRESENCIAL">Presencial</option></select>
            </div>
            <div class="campo"><label>Fecha de inicio</label><input name="fechaInicio" type="date" required [(ngModel)]="f.fechaInicio"></div>
            <div class="campo"><label>Precio</label><input name="precio" type="number" min="0.01" step="0.01" required [(ngModel)]="f.precio"></div>
            <div class="campo"><label>Moneda</label>
              <select name="moneda" [(ngModel)]="f.moneda"><option value="PEN">PEN (S/)</option><option value="USD">USD ($)</option></select>
            </div>
            <div class="campo"><label>Cupos</label><input name="cupos" type="number" min="1" required [(ngModel)]="f.cupos"></div>
            <div class="campo"><label>Horario</label><input name="horario" maxlength="120" [(ngModel)]="f.horario" placeholder="Lun y Mie 7:00 pm - 10:00 pm"></div>
          </div>
          <div class="campo">
            <label>{{ f.modalidad === 'ONLINE' ? 'Enlace de la clase (solo lo ven quienes pagaron)' : 'Direccion / aula' }}</label>
            <input name="ubicacion" maxlength="255" [(ngModel)]="f.ubicacion">
          </div>
          <div class="campo"><label>Descripcion</label><textarea name="descripcion" rows="3" [(ngModel)]="f.descripcion"></textarea></div>
          <label class="check mb"><input type="checkbox" name="activo" [(ngModel)]="f.activo"> Visible en el catalogo</label>
          <div class="fila">
            <button class="btn btn-primario" [disabled]="frm.invalid || guardando()">{{ guardando() ? 'Guardando...' : 'Guardar' }}</button>
            <button type="button" class="btn" (click)="form.set(null)">Cancelar</button>
          </div>
        </form>
      </section>
    }

    @if (error()) { <div class="alerta alerta-error">{{ error() }}</div> }
    <div class="tarjeta sin-padding tabla-scroll">
      <table>
        <thead><tr><th>Codigo</th><th>Curso</th><th>Modalidad</th><th>Inicio</th><th class="num">Precio</th><th class="num">Cupos</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          @for (c of cursos(); track c.id) {
            <tr>
              <td><b>{{ c.codigo }}</b></td>
              <td>{{ c.nombre }}</td>
              <td><app-estado [estado]="c.modalidad" /></td>
              <td>{{ c.fechaInicio | fechaCurso: 'corta' }}</td>
              <td class="num">{{ c.precio | currency: c.moneda : 'symbol-narrow' : '1.2-2' }}</td>
              <td class="num">{{ c.cupos }}</td>
              <td><span class="badge" [class.ok]="c.activo" [class.neutro]="!c.activo">{{ c.activo ? 'Visible' : 'Oculto' }}</span></td>
              <td><button class="btn btn-chico" (click)="editar(c)">Editar</button></td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="vacio">{{ cargando() ? 'Cargando...' : 'No hay cursos' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminCursosPage implements OnInit {
  private readonly api = inject(MatriculaApi);
  private readonly toast = inject(ToastService);

  protected readonly cursos = signal<Curso[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly form = signal<CursoRequest | null>(null);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly errorForm = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.cursosAdmin().subscribe({
      next: (l) => { this.cursos.set([...l].sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio))); this.cargando.set(false); },
      error: (e) => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  protected nuevo(): void {
    this.editandoId.set(null);
    this.errorForm.set(null);
    this.form.set(vacio());
  }

  protected editar(c: Curso): void {
    this.editandoId.set(c.id);
    this.errorForm.set(null);
    this.form.set({
      codigo: c.codigo, nombre: c.nombre, descripcion: c.descripcion ?? '', modalidad: c.modalidad, precio: Number(c.precio),
      moneda: c.moneda, fechaInicio: c.fechaInicio, horario: c.horario ?? '', ubicacion: c.ubicacion ?? '', cupos: c.cupos, activo: c.activo,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected guardar(): void {
    const f = this.form();
    if (!f) return;
    this.guardando.set(true);
    this.errorForm.set(null);
    const id = this.editandoId();
    const peticion = id ? this.api.actualizarCurso(id, f) : this.api.crearCurso(f);
    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.set(null);
        this.toast.ok(id ? 'Curso actualizado' : 'Curso creado');
        this.cargar();
      },
      error: (e) => { this.guardando.set(false); this.errorForm.set(mensajeError(e)); },
    });
  }
}
