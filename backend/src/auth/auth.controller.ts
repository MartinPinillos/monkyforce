import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthCookieService } from './auth-cookie.service';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest, AuthUser } from './auth-user';
import { AuthGuard } from './auth.guard';

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: AuthCookieService,
  ) {}

  // Devuelve el usuario de la sesión vigente con sus roles y permisos.
  @Get('sesion')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  obtenerSesion(@Req() request: AuthenticatedRequest): AuthUser {
    return request.user;
  }

  @Post('login')
  @HttpCode(200)
  async iniciarSesion(
    @Body('loginName') loginName: unknown,
    @Body('password') password: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthUser> {
    const { tokens, user } = await this.auth.iniciarSesion(loginName, password);
    this.cookies.setCookies(response, tokens);
    return user;
  }

  // Renueva el acceso y reemplaza las cookies usando el token de renovación.
  @Post('renovar-sesion')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async renovarSesion(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthUser> {
    const { tokens, user } = await this.auth.renovarSesion(
      this.cookies.leerTokenRenovacion(request),
    );
    this.cookies.setCookies(response, tokens);
    return user;
  }

  @Post('logout')
  @HttpCode(204)
  async cerrarSesion(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.cerrarSesion(
      this.cookies.leerTokenAcceso(request),
      this.cookies.leerTokenRenovacion(request),
    );
    this.cookies.limpiarCookies(response);
  }
}
