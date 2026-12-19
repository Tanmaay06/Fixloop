import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ERROR_CODES, type ProblemDetails } from '@fixloop/shared-types';
import type { Request, Response } from 'express';
import { problemTypeUri } from '../../config/app-config';
import { ProblemException } from '../errors/problem.exception';

/**
 * Formats all HTTP and unexpected errors as RFC 7807 Problem Details JSON.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ProblemDetails = {
      type: problemTypeUri(ERROR_CODES.INTERNAL_ERROR),
      title: 'Internal server error',
      status,
      detail: 'An unexpected error occurred.',
      instance: request.originalUrl,
      code: ERROR_CODES.INTERNAL_ERROR,
    };

    if (exception instanceof ProblemException) {
      status = exception.getStatus();
      body = {
        type: problemTypeUri(exception.code),
        title: (exception.getResponse() as { title: string }).title,
        status,
        detail: (exception.getResponse() as { detail: string }).detail,
        instance: request.originalUrl,
        code: exception.code,
        ...(exception.errors ? { errors: exception.errors } : {}),
      };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const raw = exception.getResponse();
      const rawObj =
        typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
      const message = rawObj.message;
      const detail = Array.isArray(message)
        ? message.join('; ')
        : typeof message === 'string'
          ? message
          : exception.message;

      const code =
        status === HttpStatus.BAD_REQUEST
          ? ERROR_CODES.VALIDATION_FAILED
          : status === HttpStatus.UNAUTHORIZED
            ? ERROR_CODES.UNAUTHORIZED
            : status === HttpStatus.FORBIDDEN
              ? ERROR_CODES.FORBIDDEN
              : status === HttpStatus.CONFLICT
                ? ERROR_CODES.CONFLICT
                : status === HttpStatus.UNPROCESSABLE_ENTITY
                  ? ERROR_CODES.UNPROCESSABLE_ENTITY
                  : `ERR_HTTP_${status}`;

      body = {
        type: problemTypeUri(code),
        title: exception.name.replace(/Exception$/, ''),
        status,
        detail,
        instance: request.originalUrl,
        code,
      };
    }

    response.status(status).type('application/problem+json').json(body);
  }
}
