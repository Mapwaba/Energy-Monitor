/** Exact allowlist of approved disposable integration test database names (F-04). */
export const APPROVED_TEST_DB_NAMES = new Set([
  'enegry_monitor_test',
  'enegry_monitor_ci_test',
  'enegry_monitor_ephemeral_test',
]);

/** Minimum supported versions (W1.7). */
export const MIN_PG_VERSION_NUM = 160000;
export const MIN_POSTGIS_VERSION: readonly number[] = [3, 4];

/**
 * Required database-level disposable marker (W1.8 F-02).
 * Set once when provisioning an ephemeral test DB:
 *   COMMENT ON DATABASE enegry_monitor_test IS 'ENEGRY_MONITOR_DISPOSABLE_TEST_DB=true';
 * Survives DROP SCHEMA public CASCADE; prevents tunneled shared/prod DBs from passing.
 */
export const DISPOSABLE_DB_MARKER = 'ENEGRY_MONITOR_DISPOSABLE_TEST_DB=true';

export interface SafeTestDbConfig {
  url: string;
  expectedDbName: string;
}

export type QueryFn = (sql: string) => Promise<{ rows: Array<Record<string, unknown>> }>;

/** Parses the leading numeric part of a version string, e.g. '3.4.2dev' -> [3, 4, 2]. */
export function parseVersion(value: string | null | undefined): number[] {
  const match = String(value ?? '').match(/^\d+(\.\d+)*/);
  return match ? match[0].split('.').map(Number) : [];
}

export function versionAtLeast(actual: number[], minimum: readonly number[]): boolean {
  if (actual.length === 0) return false;
  const len = Math.max(actual.length, minimum.length);
  for (let i = 0; i < len; i++) {
    const a = actual[i] ?? 0;
    const b = minimum[i] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return true;
}

export function assertSafeTestDatabaseUrl(
  url: string | undefined,
  allowDestructiveReset: string | undefined = process.env.ALLOW_DESTRUCTIVE_TEST_RESET,
): SafeTestDbConfig {
  if (!url) {
    throw new Error('TEST_DATABASE_URL must be explicitly set when RUN_PG_INTEGRATION=true.');
  }
  if (allowDestructiveReset !== 'true') {
    throw new Error(
      'ALLOW_DESTRUCTIVE_TEST_RESET=true is required before any destructive test database reset.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('TEST_DATABASE_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(`Unsafe host '${host}': integration tests must target localhost or 127.0.0.1.`);
  }

  for (const [key, val] of parsed.searchParams.entries()) {
    if (!(key === 'sslmode' && val === 'disable')) {
      throw new Error(`Unexpected connection parameter '${key}=${val}' rejected by safety guard.`);
    }
  }

  const dbName = parsed.pathname.replace(/^\/+/, '').toLowerCase();
  if (!APPROVED_TEST_DB_NAMES.has(dbName)) {
    throw new Error(
      `Unapproved database name '${dbName}'. Must be in exact allowlist: ${[...APPROVED_TEST_DB_NAMES].join(', ')}.`,
    );
  }

  return { url, expectedDbName: dbName };
}

export async function verifyConnectedDatabaseIdentity(
  queryFn: QueryFn,
  expectedDbName: string,
): Promise<{ currentDatabase: string; pgVersion: string; postgisVersion: string; dbMarker: string }> {
  const res = await queryFn(
    `SELECT current_database() AS db,
            current_setting('server_version_num')::int AS ver_num,
            version() AS pg_version,
            (SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = current_database()) AS db_marker`,
  );
  const row = res.rows[0];
  const currentDatabase = String(row?.db ?? '').toLowerCase();
  if (!currentDatabase) {
    throw new Error('Unable to verify connected database identity. Aborting.');
  }
  if (currentDatabase !== expectedDbName.toLowerCase()) {
    throw new Error(
      `Connected database identity mismatch: expected '${expectedDbName}', got '${currentDatabase}'. Aborting.`,
    );
  }
  const dbMarker = String(row?.db_marker ?? '').trim();
  if (dbMarker !== DISPOSABLE_DB_MARKER) {
    throw new Error(
      `Missing or invalid disposable database marker (expected '${DISPOSABLE_DB_MARKER}', got '${dbMarker || '(none)'}'). Refusing destructive operation.`,
    );
  }
  const verNum = Number(row?.ver_num ?? 0);
  if (!(verNum >= MIN_PG_VERSION_NUM)) {
    throw new Error(`PostgreSQL 16+ required (server_version_num=${verNum}).`);
  }

  const pgis = await queryFn(
    `SELECT (SELECT extversion FROM pg_extension WHERE extname = 'postgis') AS installed,
            (SELECT default_version FROM pg_available_extensions WHERE name = 'postgis') AS available`,
  );
  const installed = pgis.rows[0]?.installed as string | null | undefined;
  const available = pgis.rows[0]?.available as string | null | undefined;
  const effective = installed ?? available;
  if (!effective) {
    throw new Error('PostGIS extension is not installed or available on this server. Aborting.');
  }
  if (!versionAtLeast(parseVersion(effective), MIN_POSTGIS_VERSION)) {
    throw new Error(`PostGIS 3.4+ required (found ${effective}).`);
  }

  return { currentDatabase, pgVersion: String(row?.pg_version ?? ''), postgisVersion: effective, dbMarker };
}

export async function resetDisposableDatabase(
  queryFn: QueryFn,
  cfg: SafeTestDbConfig,
): Promise<void> {
  await verifyConnectedDatabaseIdentity(queryFn, cfg.expectedDbName);
  await queryFn('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await queryFn('CREATE EXTENSION IF NOT EXISTS pgcrypto;');
  await queryFn('CREATE EXTENSION IF NOT EXISTS postgis;');
}
