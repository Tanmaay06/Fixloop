import 'reflect-metadata';
import { EventEmitter } from 'node:events';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { PassThrough } from 'node:stream';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ERROR_CODES } from '@fixloop/shared-types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../app.module';
import { DatabaseService } from '../database/database.service';
import { configureApp } from '../main';
import { JwtTokenService } from './jwt.service';
import { hashOtp, hashPassword, verifyPassword } from './password.util';

interface DispatchResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Record<string, unknown>;
}

async function dispatchHttp(
  app: INestApplication,
  opts: {
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    path: string;
    headers?: Record<string, string>;
    body?: unknown;
  },
): Promise<DispatchResponse> {
  const expressApp = app.getHttpAdapter().getInstance() as (
    req: IncomingMessage,
    res: ServerResponse,
  ) => void;

  const payload = opts.body !== undefined ? Buffer.from(JSON.stringify(opts.body)) : null;
  const socket = Object.assign(new PassThrough(), {
    remoteAddress: '127.0.0.1',
  }) as unknown as Socket;

  const req = new IncomingMessage(socket);
  req.method = opts.method;
  req.url = opts.path;
  req.headers = {
    host: 'localhost',
    ...(payload
      ? {
          'content-type': 'application/json',
          'content-length': String(payload.length),
        }
      : {}),
    ...Object.fromEntries(Object.entries(opts.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v])),
  };

  if (payload) {
    req.push(payload);
  }
  req.push(null);

  const res = new ServerResponse(req);
  const chunks: Buffer[] = [];

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  res.write = ((chunk: unknown, ...rest: unknown[]) => {
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return (origWrite as (...args: unknown[]) => boolean)(chunk, ...rest);
  }) as typeof res.write;

  return new Promise<DispatchResponse>((resolve, reject) => {
    const emitter = new EventEmitter();
    res.assignSocket(
      Object.assign(new PassThrough(), {
        writable: true,
        destroyed: false,
        cork: () => {},
        uncork: () => {},
        on: emitter.on.bind(emitter),
        once: emitter.once.bind(emitter),
        emit: emitter.emit.bind(emitter),
        removeListener: emitter.removeListener.bind(emitter),
      }) as never,
    );

    res.end = ((chunk?: unknown, ...rest: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const result = (origEnd as (...args: unknown[]) => ServerResponse)(chunk, ...rest);
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let parsedBody: Record<string, unknown> = {};
      if (rawBody) {
        try {
          parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
        } catch {
          parsedBody = { raw: rawBody };
        }
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders() as Record<string, string | string[] | undefined>,
        body: parsedBody,
      });
      return result;
    }) as typeof res.end;

    try {
      expressApp(req, res);
    } catch (err) {
      reject(err);
    }
  });
}

describe('Phase 0 API foundations, auth, RBAC, and RFC 7807', () => {
  let app: INestApplication;
  let jwtService: JwtTokenService;

  const mockDbService = {
    withTenant: vi.fn(),
    resolveOrgIdBySlug: vi.fn(),
    checkHealth: vi
      .fn()
      .mockResolvedValue({ ok: true, extensions: ['ltree', 'postgis', 'vector'] }),
    onModuleDestroy: vi.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue(mockDbService)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    jwtService = moduleRef.get(JwtTokenService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('hashes and verifies passwords and OTPs safely', () => {
    const hash = hashPassword('StrongPass123!');
    expect(verifyPassword('StrongPass123!', hash)).toBe(true);
    expect(verifyPassword('WrongPass123!', hash)).toBe(false);

    const otp1 = hashOtp('+919876543210', '123456', 'pepper');
    const otp2 = hashOtp('+919876543210', '654321', 'pepper');
    expect(otp1).not.toBe(otp2);
    expect(otp1).toHaveLength(64);
  });

  it('serves /v1/health with extensions and minSupportedAppVersion', async () => {
    const res = await dispatchHttp(app, { method: 'GET', path: '/v1/health' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      minSupportedAppVersion: '1.0.0',
      database: {
        ok: true,
        extensions: ['ltree', 'postgis', 'vector'],
      },
    });
  });

  it('rejects outdated mobile app versions with 426 RFC 7807 Problem Details', async () => {
    const res = await dispatchHttp(app, {
      method: 'GET',
      path: '/v1/health',
      headers: { 'x-app-version': '0.9.0' },
    });

    expect(res.status).toBe(426);
    expect(String(res.headers['content-type'])).toContain('application/problem+json');
    expect(res.body.code).toBe(ERROR_CODES.APP_VERSION_OUTDATED);
    expect(res.body.status).toBe(426);
  });

  it('rejects unauthenticated access with RFC 7807 401', async () => {
    const res = await dispatchHttp(app, {
      method: 'GET',
      path: '/v1/orgs/current',
      headers: { 'x-app-version': '1.0.0' },
    });

    expect(res.status).toBe(401);
    expect(String(res.headers['content-type'])).toContain('application/problem+json');
    expect(res.body.code).toBe(ERROR_CODES.UNAUTHORIZED);
  });

  it('enforces role-based access control on manager endpoints', async () => {
    const residentToken = jwtService.sign({
      sub: '00000000-0000-4000-8000-000000000001',
      orgId: '00000000-0000-4000-8000-000000000010',
      role: 'resident',
      locale: 'en',
    });

    const res = await dispatchHttp(app, {
      method: 'PATCH',
      path: '/v1/orgs/current/settings',
      headers: { authorization: `Bearer ${residentToken}` },
      body: { alertBudgetPerSitePerDay: 5 },
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe(ERROR_CODES.FORBIDDEN);
  });

  it('returns RFC 7807 400 validation errors with field details', async () => {
    const res = await dispatchHttp(app, {
      method: 'POST',
      path: '/v1/orgs',
      body: { name: '', slug: 'BAD SLUG' },
    });

    expect(res.status).toBe(400);
    expect(String(res.headers['content-type'])).toContain('application/problem+json');
    expect(res.body.code).toBe(ERROR_CODES.VALIDATION_FAILED);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect((res.body.errors as unknown[]).length).toBeGreaterThan(0);
  });

  it('pins DB tenant context to the JWT orgId claim on authenticated endpoints', async () => {
    const orgA = '00000000-0000-4000-8000-0000000000aa';
    const userA = '00000000-0000-4000-8000-000000000001';
    mockDbService.withTenant.mockResolvedValueOnce({
      id: orgA,
      name: 'Sunrise Hostel',
      slug: 'sunrise-hostel',
    });

    const managerToken = jwtService.sign({
      sub: userA,
      orgId: orgA,
      role: 'manager',
      locale: 'en',
    });

    const res = await dispatchHttp(app, {
      method: 'GET',
      path: '/v1/orgs/current',
      headers: { authorization: `Bearer ${managerToken}` },
    });

    expect(res.status).toBe(200);
    expect(mockDbService.withTenant).toHaveBeenCalledWith(orgA, expect.any(Function));
  });

  it('uses OtpProvider with fixed dev OTP code in non-production environments', async () => {
    const orgA = '00000000-0000-4000-8000-0000000000aa';
    mockDbService.resolveOrgIdBySlug.mockResolvedValueOnce(orgA);
    mockDbService.withTenant.mockImplementationOnce(async (_orgId, fn) => {
      const insertChain = { values: vi.fn().mockResolvedValue(undefined) };
      return fn({ insert: vi.fn(() => insertChain) });
    });

    const res = await dispatchHttp(app, {
      method: 'POST',
      path: '/v1/auth/otp/request',
      body: { orgSlug: 'sunrise-hostel', phone: '+919876543210' },
    });

    expect(res.status).toBe(200);
    expect(res.body.debugCode).toBe('123456');
  });
});
