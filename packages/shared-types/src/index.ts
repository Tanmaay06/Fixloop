export const USER_ROLES = ['resident', 'technician', 'manager', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES: readonly UserRole[] = ['technician', 'manager', 'admin'];

export const SUPPORTED_LOCALES = ['en', 'hi'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const SITE_TYPES = ['college_hostel', 'residential_society', 'commercial_office'] as const;
export type SiteType = (typeof SITE_TYPES)[number];

export const ASSET_MEDIUMS = ['water', 'power', 'hvac', 'drainage'] as const;
export type AssetMedium = (typeof ASSET_MEDIUMS)[number];

export const LOCATION_KINDS = ['site', 'building', 'floor', 'room', 'zone'] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

export const COMPLAINT_STATUSES = [
  'submitted',
  'triaged',
  'assigned',
  'in_progress',
  'pending_verification',
  'resolved',
  'reopened',
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const PULSE_WINDOWS_HOURS: Record<AssetMedium, number> = {
  water: 24,
  power: 48,
  hvac: 72,
  drainage: 24,
};

export interface OrgSettings {
  siteType: SiteType;
  defaultLocale: SupportedLocale;
  supportedLocales: SupportedLocale[];
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  pulseWindowsHours: Record<AssetMedium, number>;
  alertBudgetPerSitePerDay: number;
  repairReplaceThresholdPct: number;
  verificationWindowHours: number;
  mediaRetentionMonths: number;
}

export const DEFAULT_ORG_SETTINGS: OrgSettings = {
  siteType: 'college_hostel',
  defaultLocale: 'en',
  supportedLocales: ['en', 'hi'],
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  pulseWindowsHours: { ...PULSE_WINDOWS_HOURS },
  alertBudgetPerSitePerDay: 10,
  repairReplaceThresholdPct: 50,
  verificationWindowHours: 48,
  mediaRetentionMonths: 24,
};

export interface AuthClaims {
  sub: string;
  orgId: string;
  role: UserRole;
  locale: SupportedLocale;
  iat?: number;
  exp?: number;
}

export const APP_HEADERS = {
  appVersion: 'x-app-version',
  requestId: 'x-request-id',
} as const;

export const ERROR_CODES = {
  UNAUTHORIZED: 'ERR_UNAUTHORIZED',
  FORBIDDEN: 'ERR_FORBIDDEN',
  TENANT_CONTEXT_MISSING: 'ERR_TENANT_CONTEXT_MISSING',
  APP_VERSION_OUTDATED: 'ERR_APP_VERSION_OUTDATED',
  OTP_INVALID: 'ERR_OTP_INVALID',
  OTP_EXPIRED: 'ERR_OTP_EXPIRED',
  OTP_MAX_ATTEMPTS: 'ERR_OTP_MAX_ATTEMPTS',
  INVALID_CREDENTIALS: 'ERR_INVALID_CREDENTIALS',
  ORG_NOT_FOUND: 'ERR_ORG_NOT_FOUND',
  ORG_SLUG_CONFLICT: 'ERR_ORG_SLUG_CONFLICT',
  USER_NOT_FOUND: 'ERR_USER_NOT_FOUND',
  CONFLICT: 'ERR_CONFLICT',
  VALIDATION_FAILED: 'ERR_VALIDATION_FAILED',
  UNPROCESSABLE_ENTITY: 'ERR_UNPROCESSABLE_ENTITY',
  INTERNAL_ERROR: 'ERR_INTERNAL_ERROR',
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  code: string;
  errors?: Array<{ field: string; message: string }>;
}

/**
 * Compares two semantic version strings (major.minor.patch).
 * Returns -1 if a < b, 0 if a === b, 1 if a > b, or null if either is malformed.
 */
export function compareSemver(a: string, b: string): -1 | 0 | 1 | null {
  const parse = (v: string): [number, number, number] | null => {
    const cleaned = v.trim().replace(/^v/, '');
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(cleaned);
    if (!match) return null;
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  };

  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return null;

  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff < 0) return -1;
    if (diff > 0) return 1;
  }
  return 0;
}
