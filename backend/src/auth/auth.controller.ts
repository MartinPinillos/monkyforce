import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthCookieService } from './auth-cookie.service';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth-user';

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: AuthCookieService,
  ) {}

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
