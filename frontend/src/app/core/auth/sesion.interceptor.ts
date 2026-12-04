import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { entorno } from '../../../environments/environment';
import { AuthService } from './auth.service';

export const interceptorSesion: HttpInterceptorFn = (solicitud, siguiente) => {
  const ruta = solicitud.url.split('?')[0];
  if (ruta !== entorno.urlApi && !ruta.startsWith(`${entorno.urlApi}/`)) {
    return siguiente(solicitud);
  }

  const sesion = inject(AuthService);
  const enrutador = inject(Router);
  const versionSesion = sesion.obtenerVersionSesion();
  const versionAcceso = sesion.obtenerVersionAcceso();
  const peticion = solicitud.clone({ withCredentials: true });
  const esOperacionDeSesion = ['login', 'logout', 'renovar-sesion'].some(
    (operacion) => ruta === `${entorno.urlApi}/auth/${operacion}`,
  );

  const volverAlLogin = () => {
    if (!sesion.cerrandoSesion() && sesion.descartarSesion(versionSesion)) {
      void enrutador.navigate(['/login']);
    }
  };
  const mostrarAccesoDenegado = () => {
    if (versionSesion === sesion.obtenerVersionSesion()) {
      void enrutador.navigate(['/acceso-denegado']);
    }
  };

  return siguiente(peticion).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || esOperacionDeSesion) {
        return throwError(() => error);
      }
      if (error.status === 403) mostrarAccesoDenegado();
      if (error.status !== 401 || sesion.cerrandoSesion()) return throwError(() => error);

      return from(sesion.renovarSesion(versionSesion, versionAcceso)).pipe(
        catchError((errorRenovacion: unknown) => {
          volverAlLogin();
          return throwError(() => errorRenovacion);
        }),
        switchMap(() => {
          if (versionSesion !== sesion.obtenerVersionSesion()) {
            return throwError(
              () => new Error('La sesión cambió antes de reintentar la solicitud.'),
            );
          }
          return siguiente(peticion).pipe(
            catchError((errorReintento: unknown) => {
              if (errorReintento instanceof HttpErrorResponse) {
                if (errorReintento.status === 401) volverAlLogin();
                if (errorReintento.status === 403) mostrarAccesoDenegado();
              }
              return throwError(() => errorReintento);
            }),
          );
        }),
      );
    }),
  );
};
