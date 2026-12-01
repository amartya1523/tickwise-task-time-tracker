import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');

/**
 * Creates a database handle with a single `query(text, params)` method.
 *
 * - With a connection string it uses a regular Postgres pool (production).
 * - Without one it falls back to PGlite, an embedded Postgres build, so the
 *   app and the tests run locally with zero setup. Same SQL either way.
 */
export async function createDb({ url = '', dataDir, memory = false } = {}) {
  let db;

  if (url) {
    const { default: pg } = await import('pg');
    // Hosted Postgres wants TLS on public hostnames; local and private-network
    // hosts (no dot, e.g. Render's internal "dpg-xxxx-a") do not.
    const { hostname } = new URL(url);
    const needsSsl =
      hostname.includes('.') && !/^(localhost|127\.0\.0\.1)$/.test(hostname) && !url.includes('sslmode=disable');
    const pool = new pg.Pool({
      connectionString: url,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
      max: 10,
    });
    db = {
      kind: 'postgres',
      query: (text, params) => pool.query(text, params),
      exec: (text) => pool.query(text),
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const lite = memory ? new PGlite() : new PGlite(dataDir);
    await lite.waitReady;
    db = {
      kind: 'pglite',
      query: (text, params) => lite.query(text, params),
      exec: (text) => lite.exec(text),
      close: () => lite.close(),
    };
  }

  await db.exec(await readFile(schemaPath, 'utf8'));
  return db;
}
