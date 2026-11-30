import type { DataSourceOptions } from 'typeorm';
import { AuthSession } from '../auth/auth-session.entity';
import { User } from '../users/user.entity';
import { Role } from '../auth/role.entity';
import { Permission } from '../auth/permission.entity';
import { UserRole } from '../auth/user-role.entity';
import { RolePermission } from '../auth/role-permission.entity';
import { Tela } from '../telas/tela.entity';
import { Color } from '../telas/color.entity';
import { TelaColor } from '../telas/tela-color.entity';

export function databaseOptions(): DataSourceOptions {
  const { APP_DB_USERNAME, APP_DB_PASSWORD, APP_DB_CONNECT_STRING } =
    process.env;
  if (!APP_DB_USERNAME || !APP_DB_PASSWORD) {
    throw new Error('APP_DB_USERNAME and APP_DB_PASSWORD are required');
  }

  return {
    type: 'oracle',
    connectString: APP_DB_CONNECT_STRING ?? '127.0.0.1:1521/FREEPDB1',
    username: APP_DB_USERNAME,
    password: APP_DB_PASSWORD,
    entities: [
      User,
      AuthSession,
      Role,
      Permission,
      UserRole,
      RolePermission,
      Tela,
      Color,
      TelaColor,
    ],
    migrations: [`${__dirname}/migrations/*{.ts,.js}`],
    migrationsTransactionMode: 'none',
    synchronize: false,
  };
}
