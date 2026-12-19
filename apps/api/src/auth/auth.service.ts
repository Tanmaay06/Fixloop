import { Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, type AuthClaims } from '@fixloop/shared-types';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { ProblemException } from '../common/errors/problem.exception';
import { loadAppConfig } from '../config/app-config';
import { DatabaseService } from '../database/database.service';
import { auditLogs, otpChallenges, users } from '../database/schema';
import type { EmailLoginDto, RequestOtpDto, VerifyOtpDto } from './auth.dto';
import { JwtTokenService } from './jwt.service';
import { OTP_PROVIDER, type OtpProvider } from './otp-provider';
import { generateOtpCode, hashOtp, verifyPassword } from './password.util';

const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  private readonly config = loadAppConfig();

  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(JwtTokenService) private readonly jwtService: JwtTokenService,
    @Inject(OTP_PROVIDER) private readonly otpProvider: OtpProvider,
  ) {}

  private async resolveOrgOrThrow(slug: string): Promise<string> {
    const orgId = await this.dbService.resolveOrgIdBySlug(slug);
    if (!orgId) {
      throw new ProblemException(
        ERROR_CODES.ORG_NOT_FOUND,
        404,
        `Organization "${slug}" was not found.`,
      );
    }
    return orgId;
  }

  async requestOtp(dto: RequestOtpDto): Promise<{
    expiresAt: string;
    debugCode?: string;
  }> {
    const orgId = await this.resolveOrgOrThrow(dto.orgSlug);
    const code = this.config.nodeEnv === 'production' ? generateOtpCode() : this.config.devOtpCode;
    const codeHash = hashOtp(dto.phone, code, this.config.otpPepper);
    const expiresAt = new Date(Date.now() + this.config.otpTtlSeconds * 1000);

    await this.dbService.withTenant(orgId, async (db) => {
      await db.insert(otpChallenges).values({
        orgId,
        phone: dto.phone,
        codeHash,
        expiresAt,
      });
    });

    await this.otpProvider.sendOtp(dto.phone, code, orgId);

    return {
      expiresAt: expiresAt.toISOString(),
      ...(this.config.nodeEnv !== 'production' ? { debugCode: code } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{
    accessToken: string;
    expiresIn: number;
    user: {
      id: string;
      orgId: string;
      role: string;
      name: string;
      locale: string;
    };
  }> {
    const orgId = await this.resolveOrgOrThrow(dto.orgSlug);

    const userRecord = await this.dbService.withTenant(orgId, async (db) => {
      const [challenge] = await db
        .select()
        .from(otpChallenges)
        .where(
          and(
            eq(otpChallenges.orgId, orgId),
            eq(otpChallenges.phone, dto.phone),
            isNull(otpChallenges.consumedAt),
          ),
        )
        .orderBy(desc(otpChallenges.createdAt))
        .limit(1);

      if (!challenge) {
        throw new ProblemException(ERROR_CODES.OTP_INVALID, 401, 'No active OTP challenge found.');
      }

      if (challenge.expiresAt.getTime() < Date.now()) {
        throw new ProblemException(ERROR_CODES.OTP_EXPIRED, 401, 'Verification code has expired.');
      }

      if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
        throw new ProblemException(
          ERROR_CODES.OTP_MAX_ATTEMPTS,
          429,
          'Maximum OTP verification attempts exceeded.',
        );
      }

      const expectedHash = hashOtp(dto.phone, dto.code, this.config.otpPepper);
      if (challenge.codeHash !== expectedHash) {
        await db
          .update(otpChallenges)
          .set({ attempts: challenge.attempts + 1 })
          .where(eq(otpChallenges.id, challenge.id));
        throw new ProblemException(ERROR_CODES.OTP_INVALID, 401, 'Invalid verification code.');
      }

      await db
        .update(otpChallenges)
        .set({ consumedAt: new Date() })
        .where(eq(otpChallenges.id, challenge.id));

      let [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.orgId, orgId), eq(users.phone, dto.phone)))
        .limit(1);

      if (!user) {
        [user] = await db
          .insert(users)
          .values({
            orgId,
            role: 'resident',
            name: dto.name ?? 'Resident',
            phone: dto.phone,
            locale: dto.locale ?? 'en',
          })
          .returning();
      }

      if (!user || !user.isActive) {
        throw new ProblemException(ERROR_CODES.FORBIDDEN, 403, 'User account is inactive.');
      }

      await db.insert(auditLogs).values({
        orgId,
        actorId: user.id,
        action: 'auth.otp_verified',
        entityType: 'user',
        entityId: user.id,
        payload: { role: user.role },
      });

      return user;
    });

    const accessToken = this.jwtService.sign({
      sub: userRecord.id,
      orgId: userRecord.orgId,
      role: userRecord.role,
      locale: userRecord.locale,
    });

    return {
      accessToken,
      expiresIn: this.config.jwtTtlSeconds,
      user: {
        id: userRecord.id,
        orgId: userRecord.orgId,
        role: userRecord.role,
        name: userRecord.name,
        locale: userRecord.locale,
      },
    };
  }

  async loginWithEmail(dto: EmailLoginDto): Promise<{
    accessToken: string;
    expiresIn: number;
    user: {
      id: string;
      orgId: string;
      role: string;
      name: string;
      locale: string;
    };
  }> {
    const orgId = await this.resolveOrgOrThrow(dto.orgSlug);
    const normalizedEmail = dto.email.trim().toLowerCase();

    const userRecord = await this.dbService.withTenant(orgId, async (db) => {
      const [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.orgId, orgId), eq(users.email, normalizedEmail)))
        .limit(1);

      if (!user || !user.passwordHash || !verifyPassword(dto.password, user.passwordHash)) {
        throw new ProblemException(
          ERROR_CODES.INVALID_CREDENTIALS,
          401,
          'Invalid email or password.',
        );
      }

      if (!user.isActive) {
        throw new ProblemException(ERROR_CODES.FORBIDDEN, 403, 'User account is inactive.');
      }

      await db.insert(auditLogs).values({
        orgId,
        actorId: user.id,
        action: 'auth.email_login',
        entityType: 'user',
        entityId: user.id,
        payload: { role: user.role },
      });

      return user;
    });

    const accessToken = this.jwtService.sign({
      sub: userRecord.id,
      orgId: userRecord.orgId,
      role: userRecord.role,
      locale: userRecord.locale,
    });

    return {
      accessToken,
      expiresIn: this.config.jwtTtlSeconds,
      user: {
        id: userRecord.id,
        orgId: userRecord.orgId,
        role: userRecord.role,
        name: userRecord.name,
        locale: userRecord.locale,
      },
    };
  }

  async getMe(claims: AuthClaims) {
    return this.dbService.withTenant(claims.orgId, async (db) => {
      const [user] = await db
        .select({
          id: users.id,
          orgId: users.orgId,
          role: users.role,
          name: users.name,
          phone: users.phone,
          email: users.email,
          locale: users.locale,
          isActive: users.isActive,
        })
        .from(users)
        .where(eq(users.id, claims.sub))
        .limit(1);

      if (!user) {
        throw new ProblemException(
          ERROR_CODES.USER_NOT_FOUND,
          404,
          'Authenticated user not found.',
        );
      }

      return user;
    });
  }
}
