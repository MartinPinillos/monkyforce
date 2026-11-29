import type { Request } from 'express';

export interface AuthUser {
  id: number;
  loginName: string;
  roles: string[];
  permissions: string[];
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}
