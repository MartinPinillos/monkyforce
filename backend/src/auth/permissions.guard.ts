import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './auth-user';
import { AuthGuard } from './auth.guard';
import { REQUIRED_PERMISSIONS } from './require-permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authGuard: AuthGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndMerge<string[]>(
      REQUIRED_PERMISSIONS,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) {
      return true;
    }

    await this.authGuard.canActivate(context);
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (
      !required.every((permission) => user.permissions.includes(permission))
    ) {
      throw new ForbiddenException();
    }

    return true;
  }
}
