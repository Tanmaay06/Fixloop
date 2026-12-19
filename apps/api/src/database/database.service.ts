import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolClient } from 'pg';
import { loadAppConfig } from '../config/app-config';
import * as schema from './schema';

export type TenantDb = NodePgDatabase<typeof schema>;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(connectionString?: string) {
    const url = connectionString ?? loadAppConfig().databaseUrl;
    this.pool = new Pool({ connectionString: url });
  }

  /**
   * Executes a callback inside a transaction pinned to a single tenant via
   * transaction-local `SET LOCAL app.org_id`, enforcing PostgreSQL RLS.
   */
  async withTenant<T>(
    orgId: string,
    fn: (db: TenantDb, client: PoolClient) => Promise<T>,
  ): Promise<T> {
    if (!UUID_REGEX.test(orgId)) {
      throw new Error(`Invalid tenant orgId: ${orgId}`);
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.org_id', $1, true)", [orgId]);
      const db = drizzle(client, { schema });
      const result = await fn(db, client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Resolves an organization's UUID from its unique slug via a narrow SECURITY DEFINER
   * SQL helper so pre-auth flows do not require bypassing RLS on tables.
   */
  async resolveOrgIdBySlug(slug: string): Promise<string | null> {
    const res = await this.pool.query<{ id: string | null }>(
      'SELECT resolve_org_id_by_slug($1) AS id',
      [slug],
    );
    return res.rows[0]?.id ?? null;
  }

  async checkHealth(): Promise<{ ok: boolean; extensions: string[] }> {
    const res = await this.pool.query<{ extname: string }>(
      `SELECT extname FROM pg_extension WHERE extname IN ('postgis', 'ltree', 'vector') ORDER BY extname`,
    );
    return {
      ok: true,
      extensions: res.rows.map((r) => r.extname),
    };
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
