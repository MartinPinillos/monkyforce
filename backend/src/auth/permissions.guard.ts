import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthCookieService } from './auth-cookie.service';
import type { AuthenticatedRequest } from './auth-user';
import { AuthService } from './auth.service';
import { REQUIRED_PERMISSIONS } from './require-permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cookies: AuthCookieService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndMerge<string[]>(
      REQUIRED_PERMISSIONS,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.auth.obtenerUsuarioSesion(
      this.cookies.leerTokenAcceso(request),
    );
    request.user = user;

    if (
      !required.every((permission) => user.permissions.includes(permission))
    ) {
      throw new ForbiddenException();
    }

    return true;
  }
}
