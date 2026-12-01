import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-acceso-denegado',
  imports: [RouterLink],
  template: `
    <section>
      <h1>Acceso denegado</h1>
      <p>No tenés los permisos necesarios para acceder a esta sección.</p>
      <a class="boton-principal" routerLink="/">Volver al inicio</a>
    </section>
  `,
  styles: `
    section {
      padding: 32px 0;
    }
    p {
      color: var(--texto-secundario);
      margin: 16px 0 28px;
      line-height: 1.6;
    }
  `,
})
export class AccesoDenegadoComponent {}
