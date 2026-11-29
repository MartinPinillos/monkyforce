import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('PERMISSIONS')
export class Permission {
  @PrimaryGeneratedColumn('identity', { name: 'ID' })
  id!: number;

  @Column('varchar2', { name: 'CODE', length: 100, unique: true })
  code!: string;

  @Column('number', { name: 'ACTIVE', precision: 1, default: 1 })
  active!: number;
}
