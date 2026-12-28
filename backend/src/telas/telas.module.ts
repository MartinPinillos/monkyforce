import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tela } from './tela.entity';
import { Color } from './color.entity';
import { AuthModule } from '../auth/auth.module';
import { TelasController } from './telas.controller';
import { TelasService } from './telas.service';
import { ColoresService } from './colores.service';
import { ColoresController, TelaColoresController } from './colores.controller';
import { TelaColor } from './tela-color.entity';
import { ConversionTelasService } from './conversion-telas.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Tela, Color, TelaColor])],
  controllers: [TelasController, ColoresController, TelaColoresController],
  providers: [TelasService, ColoresService, ConversionTelasService],
  exports: [TypeOrmModule, ConversionTelasService],
})
export class TelasModule {}
