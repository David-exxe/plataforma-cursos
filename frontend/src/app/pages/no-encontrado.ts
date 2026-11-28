import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-no-encontrado',
  imports: [RouterLink],
  template: `
    <div class="contenedor pagina vacio">
      <div class="icono">🧭</div>
      <h1>Pagina no encontrada</h1>
      <p>La direccion que buscas no existe.</p>
      <a routerLink="/" class="btn btn-primario">Ir al inicio</a>
    </div>
  `,
})
export class NoEncontradoPage {}
