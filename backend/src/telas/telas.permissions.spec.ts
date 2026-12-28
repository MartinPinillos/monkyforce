import 'reflect-metadata';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { AuthenticatedRequest, AuthUser } from '../auth/auth-user';
import { AuthGuard } from '../auth/auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { ColoresController, TelaColoresController } from './colores.controller';
import { TelasController } from './telas.controller';
import { TelasService } from './telas.service';
import { ConversionTelasService } from './conversion-telas.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from './telas.permissions';

const operaciones = [
  [TelasController, 'listar', [PERMISOS_TELAS.consultar]],
  [TelasController, 'obtener', [PERMISOS_TELAS.consultar]],
  [TelasController, 'crear', [PERMISOS_TELAS.crear]],
  [TelasController, 'convertir', [PERMISOS_TELAS.consultar]],
  [TelasController, 'modificar', [PERMISOS_TELAS.modificar]],
  [TelasController, 'darDeBaja', [PERMISOS_TELAS.desactivar]],
  [ColoresController, 'listar', [PERMISOS_COLORES.consultar]],
  [ColoresController, 'obtener', [PERMISOS_COLORES.consultar]],
  [ColoresController, 'crear', [PERMISOS_COLORES.crear]],
  [ColoresController, 'modificar', [PERMISOS_COLORES.modificar]],
  [ColoresController, 'eliminar', [PERMISOS_COLORES.eliminar]],
  [
    TelaColoresController,
    'listar',
    [PERMISOS_TELAS.consultar, PERMISOS_COLORES.consultar],
  ],
  [TelaColoresController, 'asignar', [PERMISOS_TELAS.asignarColor]],
  [TelaColoresController, 'quitar', [PERMISOS_TELAS.quitarColor]],
] as const;

describe('Permisos de telas y colores', () => {
  const usuario: AuthUser = {
    id: 1,
    loginName: 'prueba',
    roles: [],
    permissions: [],
  };

  it.each(operaciones)(
    '%p.%s exige su permiso específico antes de operar',
    async (controlador, metodo, permisos) => {
      const request = { user: { ...usuario } } as AuthenticatedRequest;
      const autenticar = jest.fn().mockResolvedValue(true);
      const auth = { canActivate: autenticar } as unknown as AuthGuard;
      const guard = new PermissionsGuard(new Reflector(), auth);
      const handler = Object.getOwnPropertyDescriptor(
        controlador.prototype,
        metodo,
      )!.value as () => unknown;
      const context = new ExecutionContextHost([request], controlador, handler);
      context.setType('http');

      for (const faltante of permisos) {
        request.user.permissions = permisos.filter((p) => p !== faltante);
        await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      }
      request.user.permissions = [...permisos];
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(autenticar).toHaveBeenCalled();
    },
  );

  it('conserva el 401 cuando no existe una sesión válida', async () => {
    const auth = {
      canActivate: jest.fn().mockRejectedValue(new UnauthorizedException()),
    } as unknown as AuthGuard;
    const guard = new PermissionsGuard(new Reflector(), auth);
    const context = new ExecutionContextHost(
      [{}],
      TelasController,
      Object.getOwnPropertyDescriptor(TelasController.prototype, 'listar')!
        .value as () => unknown,
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it.each([
    ['Y', PERMISOS_TELAS.reactivar],
    ['N', PERMISOS_TELAS.desactivar],
  ] as const)(
    'PATCH activa=%s no permite eludir el permiso %s',
    (activa, permiso) => {
      const modificar = jest.fn().mockResolvedValue({ idTela: 1, activa });
      const servicio = { modificar } as unknown as TelasService;
      const controller = new TelasController(
        servicio,
        {} as ConversionTelasService,
      );
      const request = {
        user: { ...usuario, permissions: [PERMISOS_TELAS.modificar] },
      } as AuthenticatedRequest;

      expect(() => controller.modificar(1, { activa }, request)).toThrow(
        ForbiddenException,
      );
      expect(modificar).not.toHaveBeenCalled();
      request.user.permissions.push(permiso);
      expect(controller.modificar(1, { activa }, request)).toBeInstanceOf(
        Promise,
      );
      expect(modificar).toHaveBeenCalledWith(1, { activa });
    },
  );
});
