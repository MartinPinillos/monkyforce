import { Routes } from '@angular/router';
import { guardLogin, guardSesion } from './core/auth/sesion.guard';
import { AccesoDenegadoComponent } from './shared/modals/acceso-denegado.component';
import { LoginComponent } from './pages/login/login.component';
import { HomeComponent } from './pages/home/home.component';
import { PrincipalComponent } from './layout/principal.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guardLogin] },
  {
    path: '',
    component: PrincipalComponent,
    canActivate: [guardSesion],
    canActivateChild: [guardSesion],
    children: [
      { path: '', pathMatch: 'full', component: HomeComponent },
      {
        path: 'telas',
        loadComponent: () =>
          import('./pages/telas/telas.component').then((modulo) => modulo.TelasComponent),
      },
      { path: 'acceso-denegado', component: AccesoDenegadoComponent },
    ],
  },
  { path: '**', redirectTo: '' },
];
