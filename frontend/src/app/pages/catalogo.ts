import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatriculaApi } from '../core/api';
import { mensajeError } from '../core/errores';
import { Curso, Modalidad } from '../core/models';
import { EstadoBadge } from '../shared/estado-badge';
import { FechaCursoPipe } from '../shared/fecha-curso.pipe';

@Component({
  selector: 'app-catalogo',
  imports: [RouterLink, FormsModule, CurrencyPipe, FechaCursoPipe, EstadoBadge],
  template: `
    <section class="hero">
      <div class="contenedor">
        <span class="badge info">Inscripcion y pago 100 % en linea</span>
        <h1>Aprende con cursos online y presenciales</h1>
        <p>Inscribete en minutos, paga con Mercado Pago y recibe tu comprobante y avisos por WhatsApp de forma automatica.</p>
        <div class="fila stats">
          <div><b>{{ cursos().length }}</b><span>cursos abiertos</span></div>
          <div><b>{{ contar('ONLINE') }}</b><span>online</span></div>
          <div><b>{{ contar('PRESENCIAL') }}</b><span>presenciales</span></div>
        </div>
      </div>
    </section>

    <div class="contenedor pagina">
      <div class="filtros tarjeta">
        <input type="search" placeholder="Buscar por nombre o descripcion..." [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" aria-label="Buscar curso">
        <div class="fila">
          @for (op of opciones; track op.valor) {
            <button class="btn btn-chico" [class.btn-primario]="modalidad() === op.valor" (click)="modalidad.set(op.valor)">{{ op.texto }}</button>
          }
        </div>
      </div>

      @if (error()) {
        <div class="alerta alerta-error mt">
          {{ error() }}
          <button class="btn btn-chico mt" (click)="cargar()">Reintentar</button>
        </div>
      }

      @if (cargando()) {
        <div class="grid grid-cursos mt">
          @for (i of [1, 2, 3]; track i) { <div class="esqueleto" style="height: 300px"></div> }
        </div>
      } @else {
        <div class="grid grid-cursos mt">
          @for (c of filtrados(); track c.id) {
            <article class="tarjeta curso">
              <div class="franja" [class.presencial]="c.modalidad === 'PRESENCIAL'">
                <span class="codigo">{{ c.codigo }}</span>
                <app-estado [estado]="c.modalidad" />
              </div>
              <div class="cuerpo">
                <h3>{{ c.nombre }}</h3>
                <p class="suave descripcion">{{ c.descripcion }}</p>
                <ul class="datos">
                  <li>📅 Inicia el {{ c.fechaInicio | fechaCurso }}</li>
                  @if (c.horario) { <li>🕒 {{ c.horario }}</li> }
                  @if (c.modalidad === 'PRESENCIAL' && c.ubicacion) { <li>📍 {{ c.ubicacion }}</li> }
                </ul>
                <div class="cupos">
                  <div class="fila-entre chico"><span>Cupos disponibles</span><b>{{ c.cuposDisponibles ?? c.cupos }} / {{ c.cupos }}</b></div>
                  <div class="barra"><span [style.width.%]="porcentajeOcupado(c)"></span></div>
                </div>
              </div>
              <div class="pie-tarjeta fila-entre">
                <span class="precio">{{ c.precio | currency: c.moneda : 'symbol-narrow' : '1.2-2' }}</span>
                <a class="btn btn-primario" [routerLink]="['/cursos', c.id]">Ver curso</a>
              </div>
            </article>
          } @empty {
            <div class="vacio tarjeta" style="grid-column: 1 / -1">
              <div class="icono">🔎</div>
              @if (cursos().length) { No hay cursos que coincidan con tu busqueda. } @else { Aun no hay cursos abiertos. }
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .hero { background: linear-gradient(135deg, var(--primario-suave), var(--fondo) 70%); border-bottom: 1px solid var(--borde); padding: 44px 0 36px; }
    .hero h1 { max-width: 720px; margin-top: 12px; }
    .hero p { max-width: 640px; color: var(--texto-suave); font-size: 1.05rem; }
    .stats { gap: 28px; margin-top: 18px; }
    .stats div { display: flex; flex-direction: column; }
    .stats b { font-size: 1.6rem; color: var(--primario); }
    .stats span { color: var(--texto-suave); font-size: .85rem; }
    .filtros { display: flex; gap: 14px; flex-wrap: wrap; align-items: center; justify-content: space-between; padding: 14px; }
    .filtros input { max-width: 420px; flex: 1 1 240px; }
    .curso { display: flex; flex-direction: column; padding: 0; overflow: hidden; transition: transform .15s; }
    .curso:hover { transform: translateY(-2px); }
    .franja { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; background: linear-gradient(120deg, var(--primario), var(--acento)); color: #fff; }
    .franja.presencial { background: linear-gradient(120deg, var(--violeta), var(--primario)); }
    .codigo { font-weight: 800; letter-spacing: .05em; }
    .cuerpo { padding: 16px 18px; flex: 1; }
    .descripcion { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.9em; }
    .datos { list-style: none; padding: 0; margin: 0 0 14px; display: flex; flex-direction: column; gap: 4px; font-size: .9rem; }
    .cupos { display: flex; flex-direction: column; gap: 6px; }
    .pie-tarjeta { padding: 14px 18px; border-top: 1px solid var(--borde); }
    .precio { font-size: 1.3rem; font-weight: 800; }
  `],
})
export class CatalogoPage implements OnInit {
  private readonly api = inject(MatriculaApi);

  protected readonly cursos = signal<Curso[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly modalidad = signal<Modalidad | 'TODOS'>('TODOS');
  protected readonly busqueda = signal('');
  protected readonly opciones: { valor: Modalidad | 'TODOS'; texto: string }[] = [
    { valor: 'TODOS', texto: 'Todos' },
    { valor: 'ONLINE', texto: 'Online' },
    { valor: 'PRESENCIAL', texto: 'Presencial' },
  ];

  protected readonly porModalidad = computed(() =>
    this.cursos().filter((c) => this.modalidad() === 'TODOS' || c.modalidad === this.modalidad()));

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.cursos().subscribe({
      next: (l) => { this.cursos.set(l); this.cargando.set(false); },
      error: (e) => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  /** Se recalcula solo cuando cambian los cursos, la modalidad o la busqueda. */
  protected readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.porModalidad().filter((c) => !q || c.nombre.toLowerCase().includes(q) || (c.descripcion ?? '').toLowerCase().includes(q));
  });

  protected contar(m: Modalidad): number {
    return this.cursos().filter((c) => c.modalidad === m).length;
  }

  protected porcentajeOcupado(c: Curso): number {
    const libres = c.cuposDisponibles ?? c.cupos;
    return c.cupos ? Math.round(((c.cupos - libres) / c.cupos) * 100) : 0;
  }
}
