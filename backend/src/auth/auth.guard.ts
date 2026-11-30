import { Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { AuthCookieService } from './auth-cookie.service';
import type { AuthenticatedRequest } from './auth-user';
import { AuthService } from './auth.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly cookies: AuthCookieService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.auth.obtenerUsuarioSesion(
      this.cookies.leerTokenAcceso(request),
    );
    return true;
  }
}
