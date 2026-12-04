import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('COLORES')
@Unique('UQ_COLORES_1', ['nombre'])
export class Color {
  @PrimaryGeneratedColumn('identity', {
    name: 'ID_COLOR',
    primaryKeyConstraintName: 'PK_COLORES',
  })
  idColor!: number;

  @Column('varchar2', { name: 'NOMBRE', length: 40 })
  nombre!: string;
}
