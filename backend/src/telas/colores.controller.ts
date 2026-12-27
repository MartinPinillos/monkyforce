import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CrearColorDto, ModificarColorDto } from './telas.dto';
import { PERMISOS_COLORES, PERMISOS_TELAS } from './telas.permissions';
import { ColoresService } from './colores.service';
import { IdMaestroPipe } from './telas.validation';

@Controller('api/colores')
@UseGuards(AuthGuard)
export class ColoresController {
  constructor(private readonly colores: ColoresService) {}

  @Get()
  @RequirePermissions(PERMISOS_COLORES.consultar)
  listar() {
    return this.colores.listar();
  }

  @Get(':idColor')
  @RequirePermissions(PERMISOS_COLORES.consultar)
  obtener(@Param('idColor', IdMaestroPipe) id: number) {
    return this.colores.obtener(id);
  }

  @Post()
  @RequirePermissions(PERMISOS_COLORES.crear)
  crear(@Body() datos: CrearColorDto) {
    return this.colores.crear(datos);
  }

  @Patch(':idColor')
  @RequirePermissions(PERMISOS_COLORES.modificar)
  modificar(
    @Param('idColor', IdMaestroPipe) id: number,
    @Body() datos: ModificarColorDto,
  ) {
    return this.colores.modificar(id, datos);
  }

  @Delete(':idColor')
  @RequirePermissions(PERMISOS_COLORES.eliminar)
  @HttpCode(204)
  eliminar(@Param('idColor', IdMaestroPipe) id: number) {
    return this.colores.eliminar(id);
  }
}

@Controller('api/telas/:idTela/colores')
@UseGuards(AuthGuard)
export class TelaColoresController {
  constructor(private readonly colores: ColoresService) {}

  @Get()
  @RequirePermissions(PERMISOS_TELAS.consultar, PERMISOS_COLORES.consultar)
  listar(@Param('idTela', IdMaestroPipe) idTela: number) {
    return this.colores.listarPorTela(idTela);
  }

  @Post(':idColor')
  @RequirePermissions(PERMISOS_TELAS.asignarColor)
  asignar(
    @Param('idTela', IdMaestroPipe) idTela: number,
    @Param('idColor', IdMaestroPipe) idColor: number,
  ) {
    return this.colores.asignar(idTela, idColor);
  }

  @Delete(':idColor')
  @RequirePermissions(PERMISOS_TELAS.quitarColor)
  @HttpCode(204)
  quitar(
    @Param('idTela', IdMaestroPipe) idTela: number,
    @Param('idColor', IdMaestroPipe) idColor: number,
  ) {
    return this.colores.quitar(idTela, idColor);
  }
}
