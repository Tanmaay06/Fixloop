import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';

async function runMigrations(): Promise<void> {
  const connectionString = process.env.DATABASE_ADMIN_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_ADMIN_URL (owner role) must be set to run migrations; do not run migrations with DATABASE_URL.',
    );
  }

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS _fixloop_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const drizzleDir = path.resolve(__dirname, '../../drizzle');
    const entries = (await fs.readdir(drizzleDir)).filter((f) => f.endsWith('.sql')).sort();

    for (const filename of entries) {
      const existing = await client.query('SELECT 1 FROM _fixloop_migrations WHERE filename = $1', [
        filename,
      ]);
      if (existing.rowCount && existing.rowCount > 0) {
        continue;
      }

      const sqlText = await fs.readFile(path.join(drizzleDir, filename), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sqlText);
        await client.query('INSERT INTO _fixloop_migrations (filename) VALUES ($1)', [filename]);
        await client.query('COMMIT');
        console.log(`Applied migration: ${filename}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
