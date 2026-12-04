import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tela } from './tela.entity';
import { Color } from './color.entity';
import { TelaColor } from './tela-color.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Tela, Color, TelaColor])],
  exports: [TypeOrmModule],
})
export class TelasModule {}
