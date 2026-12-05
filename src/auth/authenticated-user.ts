import { UserRole } from './roles';

export interface AuthenticatedUser {
  id: string;
  email: string;
  rol: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}
