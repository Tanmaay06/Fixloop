import { Injectable } from '@nestjs/common';
import type { AuthClaims } from '@fixloop/shared-types';
import jwt from 'jsonwebtoken';
import { loadAppConfig } from '../config/app-config';

@Injectable()
export class JwtTokenService {
  private readonly config = loadAppConfig();

  sign(claims: Omit<AuthClaims, 'iat' | 'exp'>): string {
    return jwt.sign(claims, this.config.jwtSecret, {
      expiresIn: this.config.jwtTtlSeconds,
      issuer: 'fixloop-api',
    });
  }

  verify(token: string): AuthClaims {
    const decoded = jwt.verify(token, this.config.jwtSecret, {
      issuer: 'fixloop-api',
    });
    if (typeof decoded === 'string') {
      throw new Error('Invalid JWT payload');
    }
    return decoded as AuthClaims;
  }
}
