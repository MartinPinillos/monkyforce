import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Permission } from './permission.entity';
import { Role } from './role.entity';

@Entity('ROLE_PERMISSIONS')
export class RolePermission {
  @PrimaryColumn('number', { name: 'ROLE_ID' })
  roleId!: number;

  @PrimaryColumn('number', { name: 'PERMISSION_ID' })
  permissionId!: number;

  @ManyToOne(() => Role, { nullable: false })
  @JoinColumn({
    name: 'ROLE_ID',
    foreignKeyConstraintName: 'FK_ROLE_PERMISSIONS_ROLE',
  })
  role!: Role;

  @ManyToOne(() => Permission, { nullable: false })
  @JoinColumn({
    name: 'PERMISSION_ID',
    foreignKeyConstraintName: 'FK_ROLE_PERMISSIONS_PERMISSION',
  })
  permission!: Permission;

  @Column('number', { name: 'ACTIVE', precision: 1, default: 1 })
  active!: number;
}
