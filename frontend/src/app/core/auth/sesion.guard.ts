import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const guardSesion: CanActivateFn = async (ruta) => {
  const sesion = inject(AuthService);
  const enrutador = inject(Router);
  try {
    await sesion.restaurarSesion();
  } catch {
    return enrutador.createUrlTree(['/login']);
  }
  if (!sesion.usuario()) return enrutador.createUrlTree(['/login']);

  const permisos = (ruta.data['permisos'] as string[] | undefined) ?? [];
  return sesion.tienePermisos(permisos) || enrutador.createUrlTree(['/acceso-denegado']);
};

export const guardLogin: CanActivateFn = async () => {
  const sesion = inject(AuthService);
  const enrutador = inject(Router);
  try {
    await sesion.restaurarSesion();
  } catch {
    return true;
  }
  return sesion.usuario() ? enrutador.createUrlTree(['/']) : true;
};
