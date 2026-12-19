import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthClaims } from '@fixloop/shared-types';
import type { Request } from 'express';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthClaims => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.user!;
  },
);
