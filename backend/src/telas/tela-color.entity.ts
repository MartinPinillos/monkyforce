import { Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Tela } from './tela.entity';
import { Color } from './color.entity';

@Entity('TELA_COLOR')
@Index('IX_TELA_COLOR_2', ['idColor'])
export class TelaColor {
  @PrimaryColumn('number', {
    name: 'ID_TELA',
    precision: 19,
    primaryKeyConstraintName: 'PK_TELA_COLOR',
  })
  idTela!: number;

  @PrimaryColumn('number', {
    name: 'ID_COLOR',
    precision: 19,
    primaryKeyConstraintName: 'PK_TELA_COLOR',
  })
  idColor!: number;

  @ManyToOne(() => Tela, { nullable: false })
  @JoinColumn({
    name: 'ID_TELA',
    referencedColumnName: 'idTela',
    foreignKeyConstraintName: 'FK_TELA_COLOR_1',
  })
  tela!: Tela;

  @ManyToOne(() => Color, { nullable: false })
  @JoinColumn({
    name: 'ID_COLOR',
    referencedColumnName: 'idColor',
    foreignKeyConstraintName: 'FK_TELA_COLOR_2',
  })
  color!: Color;
}
