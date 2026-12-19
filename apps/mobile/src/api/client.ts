import { APP_HEADERS, type ProblemDetails } from '@fixloop/shared-types';

export const APP_VERSION = '1.0.0';

export class ApiProblemError extends Error {
  constructor(public readonly problem: ProblemDetails) {
    super(problem.detail);
    this.name = 'ApiProblemError';
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  baseUrl?: string;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const baseUrl = options.baseUrl ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/v1';
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    [APP_HEADERS.appVersion]: APP_VERSION,
  };

  if (options.token) {
    headers.authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const fallback: ProblemDetails = {
      type: 'about:blank',
      title: response.statusText || 'Request failed',
      status: response.status,
      detail: `HTTP ${response.status}`,
      code: `ERR_HTTP_${response.status}`,
    };

    try {
      const parsed = (await response.json()) as Partial<ProblemDetails>;
      if (parsed && typeof parsed.code === 'string' && typeof parsed.detail === 'string') {
        throw new ApiProblemError(parsed as ProblemDetails);
      }
    } catch (err) {
      if (err instanceof ApiProblemError) {
        throw err;
      }
    }
    throw new ApiProblemError(fallback);
  }

  return (await response.json()) as T;
}
