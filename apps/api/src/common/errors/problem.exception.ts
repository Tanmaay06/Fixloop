import { HttpException } from '@nestjs/common';
import type { ErrorCode } from '@fixloop/shared-types';
import { PROBLEM_TITLES } from '../../config/app-config';

export interface ProblemFieldError {
  field: string;
  message: string;
}

export class ProblemException extends HttpException {
  constructor(
    public readonly code: ErrorCode | string,
    status: number,
    detail: string,
    public readonly errors?: ProblemFieldError[],
    title?: string,
  ) {
    super(
      {
        code,
        title: title ?? PROBLEM_TITLES[code] ?? 'Request error',
        detail,
        errors,
      },
      status,
    );
  }
}
