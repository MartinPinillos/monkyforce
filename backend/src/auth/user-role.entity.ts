import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from '../users/user.entity';
import { Role } from './role.entity';

@Entity('USER_ROLES')
export class UserRole {
  @PrimaryColumn('number', { name: 'USER_ID' })
  userId!: number;

  @PrimaryColumn('number', { name: 'ROLE_ID' })
  roleId!: number;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({
    name: 'USER_ID',
    foreignKeyConstraintName: 'FK_USER_ROLES_USER',
  })
  user!: User;

  @ManyToOne(() => Role, { nullable: false })
  @JoinColumn({
    name: 'ROLE_ID',
    foreignKeyConstraintName: 'FK_USER_ROLES_ROLE',
  })
  role!: Role;

  @Column('number', { name: 'ACTIVE', precision: 1, default: 1 })
  active!: number;
}
