import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES, type UserRole } from '@fixloop/shared-types';
import type { Request } from 'express';
import { ProblemException } from '../common/errors/problem.exception';
import { ROLES_METADATA_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user;
    if (!user) {
      throw new ProblemException(ERROR_CODES.UNAUTHORIZED, 401, 'Authentication required.');
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ProblemException(
        ERROR_CODES.FORBIDDEN,
        403,
        `Role "${user.role}" does not have permission to perform this action.`,
      );
    }

    return true;
  }
}
