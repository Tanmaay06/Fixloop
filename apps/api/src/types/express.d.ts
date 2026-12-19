import type { AuthClaims } from '@fixloop/shared-types';

declare global {
  namespace Express {
    interface Request {
      user?: AuthClaims;
    }
  }
}

export {};
