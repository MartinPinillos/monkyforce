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
import { ColoresService } from './colores.service';
import { IdMaestroPipe } from './telas.validation';

@Controller('api/colores')
@UseGuards(AuthGuard)
export class ColoresController {
  constructor(private readonly colores: ColoresService) {}

  @Get()
  listar() {
    return this.colores.listar();
  }

  @Get(':idColor')
  obtener(@Param('idColor', IdMaestroPipe) id: number) {
    return this.colores.obtener(id);
  }

  @Post()
  crear(@Body() body: unknown) {
    return this.colores.crear(body);
  }

  @Patch(':idColor')
  modificar(
    @Param('idColor', IdMaestroPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.colores.modificar(id, body);
  }

  @Delete(':idColor')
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
  listar(@Param('idTela', IdMaestroPipe) idTela: number) {
    return this.colores.listarPorTela(idTela);
  }

  @Post(':idColor')
  asignar(
    @Param('idTela', IdMaestroPipe) idTela: number,
    @Param('idColor', IdMaestroPipe) idColor: number,
  ) {
    return this.colores.asignar(idTela, idColor);
  }

  @Delete(':idColor')
  @HttpCode(204)
  quitar(
    @Param('idTela', IdMaestroPipe) idTela: number,
    @Param('idColor', IdMaestroPipe) idColor: number,
  ) {
    return this.colores.quitar(idTela, idColor);
  }
}
