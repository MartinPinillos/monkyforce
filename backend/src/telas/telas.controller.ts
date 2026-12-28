import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth-user';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import {
  BuscarTelasDto,
  ConvertirTelaDto,
  CrearTelaDto,
  ModificarTelaDto,
} from './telas.dto';
import { ConversionTelasService } from './conversion-telas.service';
import { PERMISOS_TELAS } from './telas.permissions';
import { TelasService } from './telas.service';
import { IdMaestroPipe } from './telas.validation';

@Controller('api/telas')
@UseGuards(AuthGuard)
export class TelasController {
  constructor(
    private readonly telas: TelasService,
    private readonly conversion: ConversionTelasService,
  ) {}

  @Get()
  @RequirePermissions(PERMISOS_TELAS.consultar)
  listar(@Query() consulta: BuscarTelasDto) {
    return this.telas.listar(consulta);
  }

  @Get(':idTela')
  @RequirePermissions(PERMISOS_TELAS.consultar)
  obtener(@Param('idTela', IdMaestroPipe) id: number) {
    return this.telas.obtener(id);
  }

  @Post()
  @RequirePermissions(PERMISOS_TELAS.crear)
  crear(@Body() datos: CrearTelaDto, @Req() request: AuthenticatedRequest) {
    return this.telas.crear(datos, request.user);
  }

  @Post(':idTela/conversion')
  @HttpCode(200)
  @RequirePermissions(PERMISOS_TELAS.consultar)
  convertir(
    @Param('idTela', IdMaestroPipe) idTela: number,
    @Body() datos: ConvertirTelaDto,
  ) {
    return this.conversion.convertir(idTela, datos);
  }

  @Patch(':idTela')
  @RequirePermissions(PERMISOS_TELAS.modificar)
  modificar(
    @Param('idTela', IdMaestroPipe) id: number,
    @Body() datos: ModificarTelaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    // Cambiar activa por PATCH no permite eludir el permiso del cambio de estado.
    const permisoEstado =
      datos?.activa === 'Y'
        ? PERMISOS_TELAS.reactivar
        : datos?.activa === 'N'
          ? PERMISOS_TELAS.desactivar
          : undefined;
    if (permisoEstado && !request.user.permissions.includes(permisoEstado)) {
      throw new ForbiddenException();
    }
    return this.telas.modificar(id, datos);
  }

  @Delete(':idTela')
  @RequirePermissions(PERMISOS_TELAS.desactivar)
  @HttpCode(204)
  darDeBaja(@Param('idTela', IdMaestroPipe) id: number) {
    return this.telas.darDeBaja(id);
  }
}
