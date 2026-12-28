import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from '../../core/auth/permisos';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
})
export class SidebarComponent {
  private readonly sesion = inject(AuthService);
  protected readonly puedeConsultarTelas = computed(() =>
    this.sesion.tienePermisos([PERMISOS_TELAS.consultar]),
  );
  protected readonly puedeConsultarColores = computed(() =>
    this.sesion.tienePermisos([PERMISOS_COLORES.consultar]),
  );
}
