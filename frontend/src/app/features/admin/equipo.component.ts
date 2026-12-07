import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { mensajeDe } from '../../core/http/api-error';
import { Rol, UsuarioAdmin } from '../../core/models';
import { UsuariosAdminService } from '../../core/services/admin.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { ToastService } from '../../core/services/toast.service';
import { normalizar } from '../../core/util/texto';
import { Validadores, errorDeCampo } from '../../shared/forms';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { FechaPipe } from '../../shared/pipes';
import { VacioComponent } from '../../shared/vacio.component';

type Filtro = 'personal' | 'ESTUDIANTE' | 'todos';

const NOMBRE_ROL: Record<Rol, string> = { ADMIN: 'Administrador', GESTOR: 'Gestor de cursos', ESTUDIANTE: 'Estudiante' };

/**
 * Equipo y usuarios (solo ADMIN): crea cuentas del personal, cambia roles y desbloquea cuentas.
 *  - ADMIN:  todo el panel.
 *  - GESTOR: "bibliotecario" del catálogo — crea, edita, publica u oculta cursos y ve las inscripciones.
 */
@Component({
  selector: 'app-equipo',
  imports: [ReactiveFormsModule, IconComponent, VacioComponent, ModalComponent, FechaPipe],
  template: `
    <header class="page-head row">
      <div><h1>Equipo y usuarios</h1><p class="muted">Quién puede entrar al panel y qué puede hacer cada uno.</p></div>
      <span class="spacer"></span>
      <button type="button" class="btn btn-ghost btn-sm" [disabled]="cargando()" (click)="cargar()"><app-icon name="refresh" [size]="16" /> Actualizar</button>
      <button type="button" class="btn btn-brand btn-sm" (click)="abrirNuevo()"><app-icon name="user-plus" [size]="16" /> Nuevo miembro</button>
    </header>

    <div class="roles-guia">
      <article class="rol-card">
        <span class="rol-card-icono rol-admin"><app-icon name="shield" [size]="20" /></span>
        <div>
          <h2>Administrador</h2>
          <p>Todo el panel: pagos, finanzas, comprobantes, estudiantes, notificaciones, seguridad y este equipo.</p>
        </div>
        <span class="num rol-card-n">{{ conteo().ADMIN }}</span>
      </article>
      <article class="rol-card">
        <span class="rol-card-icono rol-gestor"><app-icon name="book-open" [size]="20" /></span>
        <div>
          <h2>Gestor de cursos</h2>
          <p>Como el bibliotecario del catálogo: crea, edita, publica u oculta cursos y ve quién se inscribió. No ve dinero ni seguridad.</p>
        </div>
        <span class="num rol-card-n">{{ conteo().GESTOR }}</span>
      </article>
      <article class="rol-card">
        <span class="rol-card-icono"><app-icon name="users" [size]="20" /></span>
        <div>
          <h2>Estudiante</h2>
          <p>Compra cursos, paga y descarga sus comprobantes. Es el rol de quien se registra en la web.</p>
        </div>
        <span class="num rol-card-n">{{ conteo().ESTUDIANTE }}</span>
      </article>
    </div>

    @if (cargando() && lista().length === 0) {
      <div class="skel" style="height:320px" aria-busy="true"></div>
    } @else if (error()) {
      <app-vacio tono="error" icono="alert-circle" titulo="No pudimos cargar los usuarios" [texto]="error()!">
        <button type="button" class="btn btn-brand" (click)="cargar()"><app-icon name="refresh" [size]="16" /> Reintentar</button>
      </app-vacio>
    } @else {
      <div class="toolbar">
        <div class="segmentos" role="tablist" aria-label="Filtrar usuarios">
          <button type="button" role="tab" [attr.aria-selected]="filtro() === 'personal'" [class.activo]="filtro() === 'personal'" (click)="filtro.set('personal')">Personal <span class="num">{{ conteo().ADMIN + conteo().GESTOR }}</span></button>
          <button type="button" role="tab" [attr.aria-selected]="filtro() === 'ESTUDIANTE'" [class.activo]="filtro() === 'ESTUDIANTE'" (click)="filtro.set('ESTUDIANTE')">Estudiantes <span class="num">{{ conteo().ESTUDIANTE }}</span></button>
          <button type="button" role="tab" [attr.aria-selected]="filtro() === 'todos'" [class.activo]="filtro() === 'todos'" (click)="filtro.set('todos')">Todos <span class="num">{{ lista().length }}</span></button>
        </div>
        <label class="search">
          <app-icon name="search" [size]="18" />
          <input type="search" placeholder="Buscar por nombre o correo" [value]="q()" (input)="q.set($any($event.target).value)" aria-label="Buscar usuarios" />
        </label>
      </div>

      @if (filtrados().length === 0) {
        <app-vacio icono="users" titulo="No hay usuarios que mostrar" [texto]="q() ? 'Prueba con otro nombre o correo.' : 'Usa «Nuevo miembro» para sumar a alguien al equipo.'" />
      } @else {
        <div class="card table-wrap table-plano">
          <table class="tbl">
            <thead><tr><th>Usuario</th><th>Rol</th><th>Seguridad</th><th>Alta</th><th><span class="sr-only">Acciones</span></th></tr></thead>
            <tbody>
              @for (u of filtrados(); track u.id) {
                <tr>
                  <td>
                    <div class="usuario-celda">
                      <span class="avatar" aria-hidden="true">{{ iniciales(u.nombre) }}</span>
                      <div>
                        <strong>{{ u.nombre }}</strong> @if (u.id === miId()) { <span class="chip chip-neutro-txt">Tú</span> }
                        <span class="cell-sub">{{ u.email }}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    @if (u.id === miId()) {
                      <span class="rol-pill" [attr.data-rol]="u.rol">{{ nombreRol(u.rol) }}</span>
                    } @else {
                      <label class="sr-only" [attr.for]="'rol-' + u.id">Rol de {{ u.nombre }}</label>
                      <select class="rol-select" [id]="'rol-' + u.id" [attr.data-rol]="u.rol" [value]="u.rol" [disabled]="trabajando() === u.id"
                              (change)="cambiarRol(u, $any($event.target))">
                        <option value="ESTUDIANTE">Estudiante</option>
                        <option value="GESTOR">Gestor de cursos</option>
                        <option value="ADMIN">Administrador</option>
                      </select>
                    }
                  </td>
                  <td>
                    @if (u.bloqueado) {
                      <span class="badge badge-bad">Bloqueada</span>
                      <span class="cell-sub">hasta {{ u.bloqueadoHasta | fecha: 'hora' }}</span>
                    } @else if (u.dosFactores) {
                      <span class="badge badge-ok">2 pasos · {{ u.metodo2fa === 'CORREO' ? 'correo' : 'app' }}</span>
                    } @else {
                      <span class="badge badge-neutral">Solo contraseña</span>
                    }
                  </td>
                  <td>{{ u.creadoEn | fecha: 'hora' }}</td>
                  <td class="acciones">
                    @if (u.bloqueado) {
                      <button type="button" class="btn btn-ghost btn-sm" [disabled]="trabajando() === u.id" (click)="desbloquear(u)">
                        @if (trabajando() === u.id) { <span class="spinner"></span> } @else { <app-icon name="unlock" [size]="15" /> } Desbloquear
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }

    <app-modal [abierto]="abierto()" titulo="Nuevo miembro del equipo" [lateral]="true" (cerrar)="abierto.set(false)">
      <form [formGroup]="form" (ngSubmit)="crear()" novalidate class="stack">
        @if (errorForm()) { <div class="alert alert-bad" role="alert"><app-icon name="alert-circle" [size]="18" /><div>{{ errorForm() }}</div></div> }

        <fieldset class="field">
          <legend class="label">¿Qué hará en la plataforma?</legend>
          <div class="opciones-rol">
            <label class="opcion-rol" [class.elegida]="form.controls.rol.value === 'GESTOR'">
              <input type="radio" formControlName="rol" value="GESTOR" />
              <app-icon name="book-open" [size]="18" />
              <span><strong>Gestor de cursos</strong><span class="cell-sub">Administra el catálogo y ve inscripciones.</span></span>
            </label>
            <label class="opcion-rol" [class.elegida]="form.controls.rol.value === 'ADMIN'">
              <input type="radio" formControlName="rol" value="ADMIN" />
              <app-icon name="shield" [size]="18" />
              <span><strong>Administrador</strong><span class="cell-sub">Acceso total, incluidos pagos y seguridad.</span></span>
            </label>
          </div>
        </fieldset>

        <div class="field">
          <label for="eq-nombre">Nombre completo</label>
          <input id="eq-nombre" type="text" formControlName="nombre" autocomplete="off" [class.invalid]="!!err('nombre')" />
          @if (err('nombre'); as m) { <span class="error-msg">{{ m }}</span> }
        </div>
        <div class="field">
          <label for="eq-email">Correo</label>
          <input id="eq-email" type="email" formControlName="email" autocomplete="off" [class.invalid]="!!err('email')" />
          @if (err('email'); as m) { <span class="error-msg">{{ m }}</span> }
        </div>
        <div class="field">
          <label for="eq-tel">Celular</label>
          <input id="eq-tel" type="tel" inputmode="tel" formControlName="telefono" placeholder="987654321" [class.invalid]="!!err('telefono')" />
          @if (err('telefono'); as m) { <span class="error-msg">{{ m }}</span> }
        </div>
        <div class="field">
          <label for="eq-pass">Contraseña inicial</label>
          <div class="row">
            <input id="eq-pass" class="mono" [type]="verClave() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" [class.invalid]="!!err('password')" style="flex:1" />
            <button type="button" class="btn btn-ghost btn-sm" (click)="generarClave()"><app-icon name="refresh" [size]="15" /> Generar</button>
          </div>
          @if (err('password'); as m) { <span class="error-msg">{{ m }}</span> }
          @else { <span class="hint">Compártela por un canal privado y pídele que active la verificación en dos pasos en «Mi cuenta».</span> }
          <label class="check"><input type="checkbox" [checked]="verClave()" (change)="verClave.set($any($event.target).checked)" /> Mostrar contraseña</label>
        </div>

        <div class="row">
          <button type="submit" class="btn btn-brand" [disabled]="guardando()">
            @if (guardando()) { <span class="spinner"></span> } Crear cuenta
          </button>
          <button type="button" class="btn btn-ghost" (click)="abierto.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class EquipoComponent {
  private readonly api = inject(UsuariosAdminService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(FormBuilder);

  protected readonly lista = signal<UsuarioAdmin[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly trabajando = signal<number | null>(null);
  protected readonly filtro = signal<Filtro>('personal');
  protected readonly q = signal('');
  protected readonly abierto = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly verClave = signal(true);
  protected readonly miId = computed(() => this.auth.usuario()?.id ?? -1);

  protected readonly form = this.fb.nonNullable.group({
    rol: ['GESTOR' as Rol, [Validators.required]],
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    telefono: ['', [Validators.required, Validadores.telefono]],
    password: ['', [Validators.required, Validadores.password]],
  });

  protected readonly conteo = computed(() => {
    const c: Record<Rol, number> = { ADMIN: 0, GESTOR: 0, ESTUDIANTE: 0 };
    for (const u of this.lista()) c[u.rol] = (c[u.rol] ?? 0) + 1;
    return c;
  });

  protected readonly filtrados = computed(() => {
    const f = this.filtro();
    const q = normalizar(this.q().trim());
    const orden: Record<Rol, number> = { ADMIN: 0, GESTOR: 1, ESTUDIANTE: 2 };
    return this.lista()
      .filter((u) => (f === 'todos' ? true : f === 'personal' ? u.rol !== 'ESTUDIANTE' : u.rol === f))
      .filter((u) => !q || normalizar(`${u.nombre} ${u.email}`).includes(q))
      .sort((a, b) => orden[a.rol] - orden[b.rol] || a.nombre.localeCompare(b.nombre, 'es'));
  });

  constructor() {
    this.cargar();
  }

  protected nombreRol(r: Rol): string {
    return NOMBRE_ROL[r];
  }

  protected iniciales(nombre: string): string {
    return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
  }

  protected err(campo: string): string | null {
    return errorDeCampo(this.form, campo);
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.listar().subscribe({
      next: (l) => {
        this.lista.set(l);
        this.cargando.set(false);
      },
      error: (e: unknown) => {
        this.error.set(mensajeDe(e));
        this.cargando.set(false);
      },
    });
  }

  protected abrirNuevo(): void {
    this.form.reset({ rol: 'GESTOR', nombre: '', email: '', telefono: '', password: '' });
    this.generarClave();
    this.errorForm.set(null);
    this.verClave.set(true);
    this.abierto.set(true);
  }

  /** Contraseña aleatoria legible (sin 0/O ni 1/l) que cumple "letras y números". */
  protected generarClave(): void {
    const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
    const numeros = '23456789';
    const todos = letras + numeros + '#$%*';
    const azar = new Uint32Array(12);
    crypto.getRandomValues(azar);
    let clave = letras[azar[0]! % letras.length]! + numeros[azar[1]! % numeros.length]!;
    for (let i = 2; i < 12; i++) clave += todos[azar[i]! % todos.length]!;
    this.form.controls.password.setValue(clave);
  }

  protected crear(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.errorForm.set(null);
    this.api
      .crear({ nombre: v.nombre.trim(), email: v.email.trim(), telefono: v.telefono.trim(), password: v.password, rol: v.rol })
      .subscribe({
        next: (u) => {
          this.guardando.set(false);
          this.abierto.set(false);
          this.lista.update((l) => [u, ...l]);
          this.filtro.set('personal');
          this.toast.exito(`Cuenta creada: ${u.nombre} ahora es ${NOMBRE_ROL[u.rol].toLowerCase()}.`);
        },
        error: (e: unknown) => {
          this.guardando.set(false);
          this.errorForm.set(mensajeDe(e));
        },
      });
  }

  protected async cambiarRol(u: UsuarioAdmin, select: HTMLSelectElement): Promise<void> {
    const nuevo = select.value as Rol;
    if (nuevo === u.rol) return;
    const ok = await this.confirm.preguntar({
      titulo: 'Cambiar rol',
      mensaje: `${u.nombre} pasará de «${NOMBRE_ROL[u.rol]}» a «${NOMBRE_ROL[nuevo]}». El cambio se aplica la próxima vez que inicie sesión.`,
      confirmar: 'Cambiar rol',
      peligro: nuevo === 'ADMIN',
    });
    if (!ok) {
      select.value = u.rol; // vuelve el selector a su valor real
      return;
    }
    this.trabajando.set(u.id);
    this.api.cambiarRol(u.id, nuevo).subscribe({
      next: (act) => {
        this.trabajando.set(null);
        this.lista.update((l) => l.map((x) => (x.id === act.id ? act : x)));
        this.toast.exito(`${act.nombre} ahora es ${NOMBRE_ROL[act.rol].toLowerCase()}.`);
      },
      error: (e: unknown) => {
        this.trabajando.set(null);
        select.value = u.rol;
        this.toast.error(mensajeDe(e));
      },
    });
  }

  protected desbloquear(u: UsuarioAdmin): void {
    this.trabajando.set(u.id);
    this.api.desbloquear(u.id).subscribe({
      next: (act) => {
        this.trabajando.set(null);
        this.lista.update((l) => l.map((x) => (x.id === act.id ? act : x)));
        this.toast.exito(`La cuenta de ${act.nombre} ya puede ingresar.`);
      },
      error: (e: unknown) => {
        this.trabajando.set(null);
        this.toast.error(mensajeDe(e));
      },
    });
  }
}
