import { ERROR_CODES, type ErrorCode } from '@fixloop/shared-types';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  jwtTtlSeconds: number;
  otpPepper: string;
  otpTtlSeconds: number;
  devOtpCode: string;
  minSupportedAppVersion: string;
}

export function loadAppConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const jwtSecret =
    process.env.JWT_SECRET ??
    (nodeEnv === 'production' ? '' : 'dev-only-change-in-production-at-least-32-chars');
  const otpPepper =
    process.env.OTP_PEPPER ??
    (nodeEnv === 'production' ? '' : 'dev-otp-pepper-change-in-production');

  if (nodeEnv === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  if (nodeEnv === 'production' && !otpPepper) {
    throw new Error('OTP_PEPPER must be configured in production');
  }

  return {
    nodeEnv,
    port: Number(process.env.PORT ?? 3000),
    databaseUrl:
      process.env.DATABASE_URL ?? 'postgresql://fixloop_app:fixloop_app_dev@localhost:5432/fixloop',
    jwtSecret,
    jwtTtlSeconds: Number(process.env.JWT_TTL_SECONDS ?? 900),
    otpPepper,
    otpTtlSeconds: Number(process.env.OTP_TTL_SECONDS ?? 300),
    devOtpCode: process.env.DEV_OTP_CODE ?? '123456',
    minSupportedAppVersion: process.env.MIN_SUPPORTED_APP_VERSION ?? '1.0.0',
  };
}

export function problemTypeUri(code: ErrorCode | string): string {
  const slug = code.toLowerCase().replace(/^err_/, '').replace(/_/g, '-');
  return `https://fixloop.dev/problems/${slug}`;
}

export const PROBLEM_TITLES: Record<string, string> = {
  [ERROR_CODES.UNAUTHORIZED]: 'Unauthorized',
  [ERROR_CODES.FORBIDDEN]: 'Forbidden',
  [ERROR_CODES.TENANT_CONTEXT_MISSING]: 'Tenant context missing',
  [ERROR_CODES.APP_VERSION_OUTDATED]: 'App update required',
  [ERROR_CODES.OTP_INVALID]: 'Invalid verification code',
  [ERROR_CODES.OTP_EXPIRED]: 'Verification code expired',
  [ERROR_CODES.OTP_MAX_ATTEMPTS]: 'Too many verification attempts',
  [ERROR_CODES.INVALID_CREDENTIALS]: 'Invalid credentials',
  [ERROR_CODES.ORG_NOT_FOUND]: 'Organization not found',
  [ERROR_CODES.ORG_SLUG_CONFLICT]: 'Organization slug already exists',
  [ERROR_CODES.USER_NOT_FOUND]: 'User not found',
  [ERROR_CODES.CONFLICT]: 'Conflict',
  [ERROR_CODES.VALIDATION_FAILED]: 'Validation failed',
  [ERROR_CODES.UNPROCESSABLE_ENTITY]: 'Unprocessable entity',
  [ERROR_CODES.INTERNAL_ERROR]: 'Internal server error',
};
