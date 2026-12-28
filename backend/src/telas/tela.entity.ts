import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../users/user.entity';
import type { UsoTela } from './telas.dto';

@Entity('TELAS')
@Unique('UQ_TELAS_1', ['nombre'])
@Check('CK_TELAS_1', "UNIDAD_MEDIDA IN ('M', 'KG')")
@Check('CK_TELAS_2', "ACTIVA IN ('Y', 'N')")
@Check('CK_TELAS_USO', "USO IN ('principal', 'complemento', 'ambas')")
@Check('CK_TELAS_CONVERSION', 'FACTOR_CONVERSION > 0')
@Check(
  'CK_TELAS_AUTORIA',
  '(ID_USUARIO_ALTA IS NULL AND FECHA_ALTA IS NULL) OR (ID_USUARIO_ALTA IS NOT NULL AND FECHA_ALTA IS NOT NULL)',
)
@Index('IX_TELAS_USUARIO_ALTA', ['idUsuarioAlta'])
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

  @Column('varchar2', { name: 'USO', length: 11, nullable: true })
  uso!: UsoTela | null;

  @Column('number', {
    name: 'FACTOR_CONVERSION',
    precision: 15,
    scale: 6,
    nullable: true,
  })
  factorConversion!: number | null;

  @Column('number', { name: 'ID_USUARIO_ALTA', nullable: true })
  idUsuarioAlta!: number | null;

  @Column('timestamp with time zone', {
    name: 'FECHA_ALTA',
    precision: 6,
    nullable: true,
  })
  fechaAlta!: Date | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({
    name: 'ID_USUARIO_ALTA',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'FK_TELAS_USUARIO_ALTA',
  })
  autorAlta?: User | null;
}
