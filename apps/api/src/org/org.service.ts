import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthClaims,
  DEFAULT_ORG_SETTINGS,
  ERROR_CODES,
  type OrgSettings,
} from '@fixloop/shared-types';
import { eq } from 'drizzle-orm';
import { JwtTokenService } from '../auth/jwt.service';
import { hashPassword } from '../auth/password.util';
import { ProblemException } from '../common/errors/problem.exception';
import { loadAppConfig } from '../config/app-config';
import { DatabaseService } from '../database/database.service';
import { auditLogs, organizations, users } from '../database/schema';
import type { CreateOrgDto, CreateOrgUserDto, UpdateOrgSettingsDto } from './org.dto';

@Injectable()
export class OrgService {
  private readonly config = loadAppConfig();

  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(JwtTokenService) private readonly jwtService: JwtTokenService,
  ) {}

  async createOrganization(dto: CreateOrgDto) {
    const existing = await this.dbService.resolveOrgIdBySlug(dto.slug);
    if (existing) {
      throw new ProblemException(
        ERROR_CODES.ORG_SLUG_CONFLICT,
        409,
        `Organization slug "${dto.slug}" is already taken.`,
      );
    }

    const orgId = crypto.randomUUID();
    const settings: OrgSettings = {
      ...DEFAULT_ORG_SETTINGS,
      siteType: dto.siteType ?? DEFAULT_ORG_SETTINGS.siteType,
    };

    try {
      const result = await this.dbService.withTenant(orgId, async (db) => {
        const [org] = await db
          .insert(organizations)
          .values({
            id: orgId,
            name: dto.name,
            slug: dto.slug,
            plan: 'pilot',
            settings,
          })
          .returning();

        const [manager] = await db
          .insert(users)
          .values({
            orgId,
            role: 'manager',
            name: dto.managerName,
            email: dto.managerEmail.trim().toLowerCase(),
            passwordHash: hashPassword(dto.managerPassword),
            locale: settings.defaultLocale,
          })
          .returning({
            id: users.id,
            orgId: users.orgId,
            role: users.role,
            name: users.name,
            email: users.email,
            locale: users.locale,
          });

        await db.insert(auditLogs).values({
          orgId,
          actorId: manager!.id,
          action: 'org.created',
          entityType: 'organization',
          entityId: orgId,
          payload: { slug: dto.slug, siteType: settings.siteType },
        });

        return { org: org!, manager: manager! };
      });

      const accessToken = this.jwtService.sign({
        sub: result.manager.id,
        orgId: result.org.id,
        role: 'manager',
        locale: result.manager.locale,
      });

      return {
        organization: result.org,
        manager: result.manager,
        accessToken,
        expiresIn: this.config.jwtTtlSeconds,
      };
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr?.code === '23505') {
        throw new ProblemException(
          ERROR_CODES.ORG_SLUG_CONFLICT,
          409,
          `Organization slug "${dto.slug}" is already taken.`,
        );
      }
      throw err;
    }
  }

  async getCurrentOrganization(claims: AuthClaims) {
    return this.dbService.withTenant(claims.orgId, async (db) => {
      const [org] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, claims.orgId))
        .limit(1);

      if (!org) {
        throw new ProblemException(ERROR_CODES.ORG_NOT_FOUND, 404, 'Organization not found.');
      }
      return org;
    });
  }

  async updateSettings(claims: AuthClaims, dto: UpdateOrgSettingsDto) {
    return this.dbService.withTenant(claims.orgId, async (db) => {
      const [org] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, claims.orgId))
        .limit(1);

      if (!org) {
        throw new ProblemException(ERROR_CODES.ORG_NOT_FOUND, 404, 'Organization not found.');
      }

      const nextSettings: OrgSettings = {
        ...org.settings,
        ...(dto.defaultLocale !== undefined ? { defaultLocale: dto.defaultLocale } : {}),
        ...(dto.alertBudgetPerSitePerDay !== undefined
          ? { alertBudgetPerSitePerDay: dto.alertBudgetPerSitePerDay }
          : {}),
        ...(dto.repairReplaceThresholdPct !== undefined
          ? { repairReplaceThresholdPct: dto.repairReplaceThresholdPct }
          : {}),
        ...(dto.verificationWindowHours !== undefined
          ? { verificationWindowHours: dto.verificationWindowHours }
          : {}),
      };

      const [updated] = await db
        .update(organizations)
        .set({ settings: nextSettings, updatedAt: new Date() })
        .where(eq(organizations.id, claims.orgId))
        .returning();

      await db.insert(auditLogs).values({
        orgId: claims.orgId,
        actorId: claims.sub,
        action: 'org.settings_updated',
        entityType: 'organization',
        entityId: claims.orgId,
        payload: dto as Record<string, unknown>,
      });

      return updated;
    });
  }

  async createUser(claims: AuthClaims, dto: CreateOrgUserDto) {
    if (!dto.phone && !dto.email) {
      throw new ProblemException(
        ERROR_CODES.VALIDATION_FAILED,
        400,
        'Either phone or email must be provided.',
      );
    }

    return this.dbService.withTenant(claims.orgId, async (db) => {
      const [created] = await db
        .insert(users)
        .values({
          orgId: claims.orgId,
          role: dto.role,
          name: dto.name,
          phone: dto.phone ?? null,
          email: dto.email ? dto.email.trim().toLowerCase() : null,
          passwordHash: dto.password ? hashPassword(dto.password) : null,
          locale: dto.locale ?? 'en',
        })
        .returning({
          id: users.id,
          orgId: users.orgId,
          role: users.role,
          name: users.name,
          phone: users.phone,
          email: users.email,
          locale: users.locale,
          isActive: users.isActive,
          createdAt: users.createdAt,
        });

      await db.insert(auditLogs).values({
        orgId: claims.orgId,
        actorId: claims.sub,
        action: 'org.user_created',
        entityType: 'user',
        entityId: created!.id,
        payload: { role: dto.role },
      });

      return created;
    });
  }

  async listUsers(claims: AuthClaims) {
    return this.dbService.withTenant(claims.orgId, async (db) => {
      return db
        .select({
          id: users.id,
          orgId: users.orgId,
          role: users.role,
          name: users.name,
          phone: users.phone,
          email: users.email,
          locale: users.locale,
          isActive: users.isActive,
          createdAt: users.createdAt,
        })
        .from(users);
    });
  }
}
