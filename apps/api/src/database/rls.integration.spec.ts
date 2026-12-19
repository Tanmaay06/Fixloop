import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_ORG_SETTINGS } from '@fixloop/shared-types';
import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseService } from './database.service';
import { auditLogs, organizations, users } from './schema';

const DATABASE_URL = process.env.DATABASE_URL;
const REQUIRE_DB_TESTS = process.env.CI === 'true' || process.env.REQUIRE_DB_TESTS === 'true';

describe('PostgreSQL RLS policy specification', () => {
  it('enables and forces RLS on every tenant-scoped table in migration SQL', async () => {
    const sqlPath = path.resolve(__dirname, '../../drizzle/0000_phase0_foundations.sql');
    const sqlText = await fs.readFile(sqlPath, 'utf8');

    const tenantTables = ['organizations', 'users', 'otp_challenges', 'audit_logs'];
    for (const table of tenantTables) {
      expect(sqlText).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      expect(sqlText).toContain(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      expect(sqlText).toContain(`ON ${table}`);
    }
    expect(sqlText).toContain('app_current_org_id()');
    expect(sqlText).toContain('trg_audit_logs_immutable');
  });
});

describe.skipIf(!DATABASE_URL && !REQUIRE_DB_TESTS)('PostgreSQL RLS live tenant isolation', () => {
  let dbService: DatabaseService;
  let appPool: Pool;
  const orgA = crypto.randomUUID();
  const orgB = crypto.randomUUID();

  beforeAll(async () => {
    if (!DATABASE_URL) {
      throw new Error('DATABASE_URL must be set when running live RLS integration tests');
    }
    dbService = new DatabaseService(DATABASE_URL);
    appPool = new Pool({ connectionString: DATABASE_URL });

    await dbService.withTenant(orgA, async (db) => {
      await db.insert(organizations).values({
        id: orgA,
        name: 'Hostel Alpha',
        slug: `alpha-${orgA.slice(0, 8)}`,
        settings: DEFAULT_ORG_SETTINGS,
      });
      await db.insert(users).values({
        orgId: orgA,
        role: 'resident',
        name: 'Alpha Resident',
        phone: '+919900000001',
      });
    });

    await dbService.withTenant(orgB, async (db) => {
      await db.insert(organizations).values({
        id: orgB,
        name: 'Hostel Beta',
        slug: `beta-${orgB.slice(0, 8)}`,
        settings: DEFAULT_ORG_SETTINGS,
      });
      await db.insert(users).values({
        orgId: orgB,
        role: 'resident',
        name: 'Beta Resident',
        phone: '+919900000002',
      });
    });
  });

  afterAll(async () => {
    if (dbService) {
      await dbService.withTenant(orgA, async (db) => {
        await db.delete(organizations).where(eq(organizations.id, orgA));
      });
      await dbService.withTenant(orgB, async (db) => {
        await db.delete(organizations).where(eq(organizations.id, orgB));
      });
      await dbService.onModuleDestroy();
    }
    if (appPool) {
      await appPool.end();
    }
  });

  it('connects as a non-superuser, NOBYPASSRLS, non-owner application role', async () => {
    const roleRes = await appPool.query<{
      rolname: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>('SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user');

    expect(roleRes.rows[0]?.rolsuper).toBe(false);
    expect(roleRes.rows[0]?.rolbypassrls).toBe(false);

    const ownerRes = await appPool.query<{ tableowner: string }>(
      "SELECT tableowner FROM pg_tables WHERE schemaname = 'public' AND tablename = 'users'",
    );
    expect(ownerRes.rows[0]?.tableowner).not.toBe(roleRes.rows[0]?.rolname);
  });

  it('returns zero rows on cross-tenant reads', async () => {
    const crossTenantUsers = await dbService.withTenant(orgA, async (db) =>
      db.select().from(users).where(eq(users.orgId, orgB)),
    );
    expect(crossTenantUsers).toHaveLength(0);

    const orgAUsers = await dbService.withTenant(orgA, async (db) => db.select().from(users));
    expect(orgAUsers).toHaveLength(1);
    expect(orgAUsers[0]?.orgId).toBe(orgA);
  });

  it('blocks inserting rows into another tenant when app.org_id does not match', async () => {
    await expect(
      dbService.withTenant(orgA, async (db) =>
        db.insert(users).values({
          orgId: orgB,
          role: 'resident',
          name: 'Cross-tenant Intruder',
          phone: '+919900000099',
        }),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('returns zero rows when app.org_id is unset', async () => {
    const res = await appPool.query('SELECT id FROM users');
    expect(res.rowCount).toBe(0);
  });

  it('enforces append-only immutability on audit_logs', async () => {
    const logId = await dbService.withTenant(orgA, async (db) => {
      const [inserted] = await db
        .insert(auditLogs)
        .values({
          orgId: orgA,
          action: 'test.event',
          entityType: 'organization',
          entityId: orgA,
          payload: {},
        })
        .returning({ id: auditLogs.id });
      return inserted!.id;
    });

    await expect(
      dbService.withTenant(orgA, async (_db, client) =>
        client.query('DELETE FROM audit_logs WHERE id = $1', [logId]),
      ),
    ).rejects.toThrow(/append-only/i);
  });
});
