import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('TELAS')
@Unique('UQ_TELAS_1', ['nombre'])
@Check('CK_TELAS_1', "UNIDAD_MEDIDA IN ('M', 'KG')")
@Check('CK_TELAS_2', "ACTIVA IN ('Y', 'N')")
export class Tela {
  @PrimaryGeneratedColumn('identity', {
    name: 'ID_TELA',
    primaryKeyConstraintName: 'PK_TELAS',
  })
  idTela!: number;

  @Column('varchar2', { name: 'NOMBRE', length: 120 })
  nombre!: string;

  @Column('varchar2', { name: 'UNIDAD_MEDIDA', length: 5 })
  unidadMedida!: 'M' | 'KG';

  @Column('number', {
    name: 'ANCHO_REFERENCIA_CM',
    precision: 16,
    scale: 3,
    nullable: true,
  })
  anchoReferenciaCm!: number | null;

  @Column('char', { name: 'ACTIVA', length: 1, default: 'Y' })
  activa!: 'Y' | 'N';
}
