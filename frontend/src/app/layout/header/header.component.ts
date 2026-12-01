import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderComponent {
  protected readonly sesion = inject(AuthService);
  private readonly enrutador = inject(Router);
  protected readonly errorSalida = signal('');

  protected async salir(): Promise<void> {
    if (this.sesion.cerrandoSesion()) return;
    this.errorSalida.set('');
    try {
      await this.sesion.cerrarSesion();
      await this.enrutador.navigate(['/login']);
    } catch {
      this.errorSalida.set('No pudimos cerrar la sesión. Intentá nuevamente.');
    }
  }
}
