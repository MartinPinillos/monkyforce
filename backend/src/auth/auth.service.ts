import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import {
  normalizarNombreUsuario,
  validarPassword,
} from '../users/user-password';
import { User } from '../users/user.entity';
import { AuthSession } from './auth-session.entity';
import { AuthTokenService, type AuthTokenPair } from './auth-token.service';
import type { AuthUser } from './auth-user';
import { Role } from './role.entity';
import { UserRole } from './user-role.entity';
import { RolePermission } from './role-permission.entity';
import { Permission } from './permission.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AuthSession)
    private readonly sessions: Repository<AuthSession>,
    private readonly tokens: AuthTokenService,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
  ) {}

  async iniciarSesion(
    login: unknown,
    password: unknown,
  ): Promise<{ tokens: AuthTokenPair; user: AuthUser }> {
    if (typeof login !== 'string' || typeof password !== 'string') {
      throw new UnauthorizedException();
    }

    const loginName = normalizarNombreUsuario(login);
    if (
      !loginName ||
      loginName.length > 100 ||
      !password ||
      password.length > 1024
    ) {
      throw new UnauthorizedException();
    }

    const user = await this.users.findOneBy({ loginName });
    const validPassword = await validarPassword(password, user?.passwordHash);
    if (!user || user.active !== 1 || !validPassword) {
      throw new UnauthorizedException();
    }

    const sessionUser = await this.cargarRolesYPermisos(user);
    const id = randomUUID();
    const pair = await this.tokens.generarTokens(user.id, id);
    await this.sessions.insert({
      id,
      userId: user.id,
      refreshTokenHash: createHash('sha256')
        .update(pair.refreshToken)
        .digest('hex'),
      expiresAt: pair.refreshExpiresAt,
      revokedAt: null,
    });

    return { tokens: pair, user: sessionUser };
  }

  async obtenerUsuarioSesion(accessToken?: string): Promise<AuthUser> {
    if (!accessToken) {
      throw new UnauthorizedException();
    }

    const payload = await this.tokens.validarTokenAcceso(accessToken);
    const user = await this.users.findOneBy({
      id: Number(payload.sub),
      active: 1,
    });
    if (!user) {
      throw new UnauthorizedException();
    }

    return this.cargarRolesYPermisos(user);
  }

  async renovarSesion(
    refreshToken?: string,
  ): Promise<{ tokens: AuthTokenPair; user: AuthUser }> {
    if (!refreshToken) {
      throw new UnauthorizedException();
    }

    const payload = await this.tokens.validarTokenRenovacion(refreshToken);
    const user = await this.users.findOneBy({
      id: Number(payload.sub),
      active: 1,
    });
    if (!user) {
      throw new UnauthorizedException();
    }

    const sessionUser = await this.cargarRolesYPermisos(user);
    const pair = await this.tokens.generarTokens(user.id, payload.sid);
    const resultado = await this.sessions.update(
      {
        id: payload.sid,
        userId: user.id,
        refreshTokenHash: createHash('sha256')
          .update(refreshToken)
          .digest('hex'),
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      {
        refreshTokenHash: createHash('sha256')
          .update(pair.refreshToken)
          .digest('hex'),
        expiresAt: pair.refreshExpiresAt,
      },
    );
    if (resultado.affected !== 1) {
      throw new UnauthorizedException();
    }

    return { tokens: pair, user: sessionUser };
  }

  async cerrarSesion(
    accessToken?: string,
    refreshToken?: string,
  ): Promise<void> {
    const payload =
      (await this.tokens.leerTokenParaCerrarSesion(refreshToken, 'refresh')) ??
      (await this.tokens.leerTokenParaCerrarSesion(accessToken, 'access'));
    if (!payload) {
      return;
    }

    await this.sessions.update(
      { id: payload.sid, userId: Number(payload.sub), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async cargarRolesYPermisos(user: User): Promise<AuthUser> {
    const assignments = await this.roles
      .createQueryBuilder('role')
      .innerJoin(UserRole, 'assignment', 'assignment.roleId = role.id')
      .leftJoin(
        RolePermission,
        'rolePermission',
        'rolePermission.roleId = role.id AND rolePermission.active = :active',
      )
      .leftJoin(
        Permission,
        'permission',
        'permission.id = rolePermission.permissionId AND permission.active = :active',
      )
      .where('assignment.userId = :userId', { userId: user.id })
      .andWhere('assignment.active = :active AND role.active = :active', {
        active: 1,
      })
      .select('role.code', 'roleCode')
      .addSelect('permission.code', 'permissionCode')
      .distinct(true)
      .getRawMany<{ roleCode: string; permissionCode: string | null }>();

    const roles = new Set<string>();
    const permissions = new Set<string>();
    for (const assignment of assignments) {
      roles.add(assignment.roleCode);
      if (assignment.permissionCode) {
        permissions.add(assignment.permissionCode);
      }
    }

    return {
      id: user.id,
      loginName: user.loginName,
      roles: [...roles].sort(),
      permissions: [...permissions].sort(),
    };
  }
}
