import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tela } from './tela.entity';
import { Color } from './color.entity';
import { AuthModule } from '../auth/auth.module';
import { TelasController } from './telas.controller';
import { TelasService } from './telas.service';
import { TelaColor } from './tela-color.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Tela, Color, TelaColor])],
  controllers: [TelasController],
  providers: [TelasService],
  exports: [TypeOrmModule],
})
export class TelasModule {}
