import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@fixloop/shared-types';
import type { Request } from 'express';
import { ProblemException } from '../common/errors/problem.exception';
import { JwtTokenService } from './jwt.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(JwtTokenService) private readonly jwtService: JwtTokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.header('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      throw new ProblemException(
        ERROR_CODES.UNAUTHORIZED,
        401,
        'Missing or malformed Bearer authorization header.',
      );
    }

    const token = authHeader.slice('Bearer '.length).trim();
    try {
      const claims = this.jwtService.verify(token);
      if (!claims.orgId || !claims.sub || !claims.role) {
        throw new ProblemException(
          ERROR_CODES.TENANT_CONTEXT_MISSING,
          401,
          'Token is missing required tenant or role claims.',
        );
      }
      request.user = claims;
      return true;
    } catch (err) {
      if (err instanceof ProblemException) {
        throw err;
      }
      throw new ProblemException(ERROR_CODES.UNAUTHORIZED, 401, 'Invalid or expired access token.');
    }
  }
}
