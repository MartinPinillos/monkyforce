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
import { TelasService } from './telas.service';
import { IdMaestroPipe } from './telas.validation';

@Controller('api/telas')
@UseGuards(AuthGuard)
export class TelasController {
  constructor(private readonly telas: TelasService) {}

  @Get()
  listar() {
    return this.telas.listar();
  }

  @Get(':idTela')
  obtener(@Param('idTela', IdMaestroPipe) id: number) {
    return this.telas.obtener(id);
  }

  @Post()
  crear(@Body() body: unknown) {
    return this.telas.crear(body);
  }

  @Patch(':idTela')
  modificar(@Param('idTela', IdMaestroPipe) id: number, @Body() body: unknown) {
    return this.telas.modificar(id, body);
  }

  @Delete(':idTela')
  @HttpCode(204)
  darDeBaja(@Param('idTela', IdMaestroPipe) id: number) {
    return this.telas.darDeBaja(id);
  }
}
