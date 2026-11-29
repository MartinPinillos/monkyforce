import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { User } from '../users/user.entity';
import { AuthCookieService } from './auth-cookie.service';
import { AuthSession } from './auth-session.entity';
import { AuthTokenService } from './auth-token.service';
import { AuthConfig } from './auth.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Role } from './role.entity';
import { Permission } from './permission.entity';
import { UserRole } from './user-role.entity';
import { RolePermission } from './role-permission.entity';
import { PermissionsGuard } from './permissions.guard';
import { AuthGuard } from './auth.guard';

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      User,
      AuthSession,
      Role,
      Permission,
      UserRole,
      RolePermission,
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthConfig,
    AuthTokenService,
    AuthCookieService,
    AuthService,
    AuthGuard,
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [AuthTokenService, AuthCookieService, AuthService, AuthGuard],
})
export class AuthModule {}
