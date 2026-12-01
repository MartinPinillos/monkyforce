import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  protected readonly sesion = inject(AuthService);
  private readonly enrutador = inject(Router);
  private readonly constructorFormulario = inject(FormBuilder);
  protected readonly ingresando = signal(false);
  protected readonly errorAcceso = signal('');
  protected readonly formulario = this.constructorFormulario.nonNullable.group({
    nombreUsuario: ['', [Validators.required, Validators.maxLength(100)]],
    clave: ['', [Validators.required, Validators.maxLength(1024)]],
  });

  protected async ingresar(): Promise<void> {
    if (this.formulario.invalid || this.ingresando()) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.ingresando.set(true);
    this.errorAcceso.set('');
    const { nombreUsuario, clave } = this.formulario.getRawValue();
    try {
      await this.sesion.iniciarSesion(nombreUsuario, clave);
      await this.enrutador.navigate(['/']);
    } catch (error) {
      this.errorAcceso.set(
        error instanceof HttpErrorResponse && error.status === 401
          ? 'El usuario o la contraseña son incorrectos.'
          : 'No pudimos iniciar sesión. Intentá nuevamente.',
      );
    } finally {
      this.ingresando.set(false);
    }
  }
}
