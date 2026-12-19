import { Injectable, type NestMiddleware } from '@nestjs/common';
import { APP_HEADERS, compareSemver, ERROR_CODES } from '@fixloop/shared-types';
import type { NextFunction, Request, Response } from 'express';
import { loadAppConfig } from '../../config/app-config';
import { ProblemException } from '../errors/problem.exception';

/**
 * Rejects mobile requests carrying an x-app-version below MIN_SUPPORTED_APP_VERSION.
 */
@Injectable()
export class AppVersionMiddleware implements NestMiddleware {
  private readonly minVersion = loadAppConfig().minSupportedAppVersion;

  use(req: Request, _res: Response, next: NextFunction): void {
    const headerValue = req.header(APP_HEADERS.appVersion);
    if (!headerValue) {
      next();
      return;
    }

    const cmp = compareSemver(headerValue, this.minVersion);
    if (cmp === null || cmp < 0) {
      throw new ProblemException(
        ERROR_CODES.APP_VERSION_OUTDATED,
        426,
        `Client version "${headerValue}" is below the minimum supported version ${this.minVersion}. Please update the app.`,
      );
    }

    next();
  }
}
