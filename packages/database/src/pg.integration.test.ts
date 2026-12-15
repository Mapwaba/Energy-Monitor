import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema/index';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const drizzleDir = path.resolve(__dirname, '../drizzle');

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

/**
 * Strictly validates TEST_DATABASE_URL and destructive-reset confirmation (F-04).
 * Pure function: performs no network or database access.
 */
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

/**
 * READ-ONLY verification of connected database identity, PostgreSQL >= 16 and PostGIS >= 3.4.
 * Issues only SELECT statements; never creates extensions or modifies the database.
 * PostGIS is accepted if installed at >= 3.4, or (on a fresh disposable DB) available at >= 3.4.
 */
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

/**
 * Destructive reset of the disposable test database.
 * Identity and version verification ALWAYS run first; no write is issued if any check fails.
 */
export async function resetDisposableDatabase(
  queryFn: QueryFn,
  cfg: SafeTestDbConfig,
): Promise<void> {
  await verifyConnectedDatabaseIdentity(queryFn, cfg.expectedDbName);
  await queryFn('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await queryFn('CREATE EXTENSION IF NOT EXISTS pgcrypto;');
  await queryFn('CREATE EXTENSION IF NOT EXISTS postgis;');
}

const runPg = process.env.RUN_PG_INTEGRATION === 'true';
const describePg = runPg ? describe : describe.skip;

/**
 * Tests in this suite run sequentially and in order (Vitest default within a file):
 * the mapping-rejection cases must run before Migration 0002 is applied successfully.
 */
describePg('PostgreSQL 16 + PostGIS 3.4 — W1.7 Live Integration Suite', () => {
  let pool: Pool;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let m2: string;
  let bootstrapSql: string;
  let org1Id: string;
  let org2Id: string;
  let pillar1Id: string;
  let pillar2Id: string;
  let org2PillarId: string;
  let catOpId: string;
  let catItId: string;
  let subOpId: string;
  let subItId: string;
  let clsOpId: string;
  let clsItId: string;
  let otherSubId: string;
  let org2CatId: string;
  let org2SubId: string;
  let org2ClsId: string;

  const trackingModeColumnExists = async () =>
    (
      await pool.query(
        `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'inventory_catalog_items' AND column_name = 'tracking_mode'`,
      )
    ).rowCount === 1;

  beforeAll(async () => {
    const cfg = assertSafeTestDatabaseUrl(
      process.env.TEST_DATABASE_URL,
      process.env.ALLOW_DESTRUCTIVE_TEST_RESET,
    );
    pool = new Pool({ connectionString: cfg.url });
    db = drizzle(pool, { schema });

    // Verification precedes every write (W1.7 item 5)
    await resetDisposableDatabase((s) => pool.query(s), cfg);

    const m0 = fs.readFileSync(path.join(drizzleDir, '0000_tricky_mathemanic.sql'), 'utf8');
    const m1 = fs.readFileSync(path.join(drizzleDir, '0001_reflective_eternals.sql'), 'utf8');
    m2 = fs.readFileSync(path.join(drizzleDir, 'proposed/0002_w1_1_architecture_hardening.sql'), 'utf8');
    bootstrapSql = fs.readFileSync(
      path.join(drizzleDir, 'proposed/0002a_inventory_mapping_bootstrap.sql'),
      'utf8',
    );

    await pool.query(m0.replaceAll('--> statement-breakpoint', ';'));
    await pool.query(m1.replaceAll('--> statement-breakpoint', ';'));

    const o1 = await pool.query(`INSERT INTO organisations (code, name) VALUES ('ORG_TEST_1', 'Org 1') RETURNING id`);
    const o2 = await pool.query(`INSERT INTO organisations (code, name) VALUES ('ORG_TEST_2', 'Org 2') RETURNING id`);
    org1Id = o1.rows[0].id;
    org2Id = o2.rows[0].id;

    await pool.query(
      `INSERT INTO inventory_catalog_items (organisation_id, sku, name_en, name_fr, tracking_mode, unit_of_measure, is_consumable)
       VALUES ($1, 'LEGACY-DRUM', 'Cable Drum', 'Touret', 'BULK', 'DRUM', false),
              ($1, 'LEGACY-LEN', 'Fibre 12F', 'Fibre 12F', 'LENGTH_BASED', 'METER', true)`,
      [org1Id],
    );

    const p1 = await pool.query(`INSERT INTO business_pillars (organisation_id, code, name_en, name_fr) VALUES ($1, 'FIBRE_OPTICS', 'Fibre', 'Fibre') RETURNING id`, [org1Id]);
    const p2 = await pool.query(`INSERT INTO business_pillars (organisation_id, code, name_en, name_fr) VALUES ($1, 'IRVE', 'IRVE', 'IRVE') RETURNING id`, [org1Id]);
    const pOrg2 = await pool.query(`INSERT INTO business_pillars (organisation_id, code, name_en, name_fr) VALUES ($1, 'FIBRE_OPTICS', 'Fibre 2', 'Fibre 2') RETURNING id`, [org2Id]);
    pillar1Id = p1.rows[0].id;
    pillar2Id = p2.rows[0].id;
    org2PillarId = pOrg2.rows[0].id;

    const cOp = await pool.query(`INSERT INTO asset_categories (organisation_id, code, asset_domain, name_en, name_fr) VALUES ($1, 'TELECOM', 'OPERATIONAL_ASSET', 'Telecom', 'Télécom') RETURNING id`, [org1Id]);
    const cIt = await pool.query(`INSERT INTO asset_categories (organisation_id, code, asset_domain, name_en, name_fr) VALUES ($1, 'IT_EQUIPMENT', 'IT_EQUIPMENT', 'IT', 'IT') RETURNING id`, [org1Id]);
    const c2 = await pool.query(`INSERT INTO asset_categories (organisation_id, code, asset_domain, name_en, name_fr) VALUES ($1, 'IRVE', 'OPERATIONAL_ASSET', 'IRVE', 'IRVE') RETURNING id`, [org1Id]);
    const cOrg2 = await pool.query(`INSERT INTO asset_categories (organisation_id, code, asset_domain, name_en, name_fr) VALUES ($1, 'TELECOM', 'OPERATIONAL_ASSET', 'Telecom 2', 'Télécom 2') RETURNING id`, [org2Id]);
    catOpId = cOp.rows[0].id;
    catItId = cIt.rows[0].id;
    org2CatId = cOrg2.rows[0].id;

    const sOp = await pool.query(`INSERT INTO asset_subcategories (organisation_id, category_id, code, name_en, name_fr) VALUES ($1, $2, 'ROUTERS', 'Routers', 'Routeurs') RETURNING id`, [org1Id, catOpId]);
    const sIt = await pool.query(`INSERT INTO asset_subcategories (organisation_id, category_id, code, name_en, name_fr) VALUES ($1, $2, 'LAPTOPS', 'Laptops', 'Portables') RETURNING id`, [org1Id, catItId]);
    const s2 = await pool.query(`INSERT INTO asset_subcategories (organisation_id, category_id, code, name_en, name_fr) VALUES ($1, $2, 'CHARGERS', 'Chargers', 'Bornes') RETURNING id`, [org1Id, c2.rows[0].id]);
    const sOrg2 = await pool.query(`INSERT INTO asset_subcategories (organisation_id, category_id, code, name_en, name_fr) VALUES ($1, $2, 'ROUTERS', 'Routers 2', 'Routeurs 2') RETURNING id`, [org2Id, org2CatId]);
    subOpId = sOp.rows[0].id;
    subItId = sIt.rows[0].id;
    otherSubId = s2.rows[0].id;
    org2SubId = sOrg2.rows[0].id;

    const clsOp = await pool.query(`INSERT INTO ci_classes (organisation_id, subcategory_id, default_business_pillar_id, code, name_en, name_fr) VALUES ($1, $2, $3, 'CLS_ROUTERS', 'Router', 'Routeur') RETURNING id`, [org1Id, subOpId, pillar1Id]);
    const clsIt = await pool.query(`INSERT INTO ci_classes (organisation_id, subcategory_id, code, name_en, name_fr) VALUES ($1, $2, 'CLS_LAPTOPS', 'Laptop', 'Portable') RETURNING id`, [org1Id, subItId]);
    const clsOrg2 = await pool.query(`INSERT INTO ci_classes (organisation_id, subcategory_id, default_business_pillar_id, code, name_en, name_fr) VALUES ($1, $2, $3, 'CLS_ROUTERS', 'Router 2', 'Routeur 2') RETURNING id`, [org2Id, org2SubId, org2PillarId]);
    clsOpId = clsOp.rows[0].id;
    clsItId = clsIt.rows[0].id;
    org2ClsId = clsOrg2.rows[0].id;

    // Pre-0002 CI with known numeric reference for sequence alignment
    await pool.query(
      `INSERT INTO configuration_items (organisation_id, ci_reference, asset_domain, name, category_id, subcategory_id, ci_class_id, business_pillar_id)
       VALUES ($1, '00000000050', 'OPERATIONAL_ASSET', 'Pre-0002 Router', $2, $3, $4, $5)`,
      [org1Id, catOpId, subOpId, clsOpId, pillar1Id],
    );
  });

  afterAll(async () => {
    await pool?.end();
  });

  it('reports connected PostgreSQL and PostGIS versions at or above the minimums', async () => {
    const env = await verifyConnectedDatabaseIdentity(
      (s) => pool.query(s),
      assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL, 'true').expectedDbName,
    );
    expect(env.pgVersion).toMatch(/PostgreSQL/);
    expect(versionAtLeast(parseVersion(env.postgisVersion), MIN_POSTGIS_VERSION)).toBe(true);
  });

  it('aborts 0002 without any change when mapping bootstrap has not been applied', async () => {
    await expect(pool.query(m2)).rejects.toThrow(/UNMAPPED DRUM\/ROLL.*bootstrap/);
    expect(await trackingModeColumnExists()).toBe(true);
  });

  it('applies the bootstrap and preflight reports the unmapped SKU per-SKU', async () => {
    await pool.query(bootstrapSql);
    const preflight = fs.readFileSync(path.join(drizzleDir, 'proposed/0002_preflight_conflict_report.sql'), 'utf8');
    const res = await pool.query(preflight);
    const unresolved = res.rows.filter((r) => r.conflict_type === 'UNRESOLVED_AMBIGUOUS_INVENTORY_UOM');
    expect(unresolved).toHaveLength(1);
    expect(String(unresolved[0].detail)).toContain('LEGACY-DRUM');
    await expect(pool.query(m2)).rejects.toThrow(/UNMAPPED DRUM\/ROLL.*Implicit fallback is forbidden/);
    expect(await trackingModeColumnExists()).toBe(true);
  });

  it('rejects a mapping whose legacy unit of measure differs from the source record', async () => {
    await pool.query(
      `INSERT INTO inventory_uom_migration_mappings (organisation_id, sku, legacy_tracking_mode, legacy_unit_of_measure, target_quantity_basis, target_unit_of_measure, approved_by)
       VALUES ($1, 'LEGACY-DRUM', 'BULK', 'ROLL', 'COUNT', 'DRUM', 'architect@kingtech.local')`,
      [org1Id],
    );
    await expect(pool.query(m2)).rejects.toThrow(/MAPPING MISMATCH \(legacy_unit_of_measure/);
    await pool.query(`DELETE FROM inventory_uom_migration_mappings WHERE sku = 'LEGACY-DRUM'`);
    expect(await trackingModeColumnExists()).toBe(true);
  });

  it('rejects a mapping whose legacy tracking mode differs from the source record', async () => {
    await pool.query(
      `INSERT INTO inventory_uom_migration_mappings (organisation_id, sku, legacy_tracking_mode, legacy_unit_of_measure, target_quantity_basis, target_unit_of_measure, approved_by)
       VALUES ($1, 'LEGACY-DRUM', 'CONSUMABLE', 'DRUM', 'COUNT', 'DRUM', 'architect@kingtech.local')`,
      [org1Id],
    );
    await expect(pool.query(m2)).rejects.toThrow(/MAPPING MISMATCH \(legacy_tracking_mode/);
    await pool.query(`DELETE FROM inventory_uom_migration_mappings WHERE sku = 'LEGACY-DRUM'`);
  });

  it('rejects orphan mapping rows that reference no source SKU in the same organisation', async () => {
    await pool.query(
      `INSERT INTO inventory_uom_migration_mappings (organisation_id, sku, legacy_tracking_mode, legacy_unit_of_measure, target_quantity_basis, target_unit_of_measure, approved_by)
       VALUES ($1, 'LEGACY-DRUM', 'BULK', 'DRUM', 'COUNT', 'DRUM', 'architect@kingtech.local'),
              ($2, 'LEGACY-DRUM', 'BULK', 'DRUM', 'COUNT', 'DRUM', 'architect@kingtech.local')`,
      [org1Id, org2Id],
    );
    await expect(pool.query(m2)).rejects.toThrow(/ORPHAN MAPPING/);
    await pool.query(`DELETE FROM inventory_uom_migration_mappings WHERE organisation_id = $1`, [org2Id]);
  });

  it('rejects incompatible legacy LENGTH_BASED + BOX without explicit mapping (W1.8 F-01)', async () => {
    await pool.query(
      `INSERT INTO inventory_catalog_items (organisation_id, sku, name_en, name_fr, tracking_mode, unit_of_measure, is_consumable)
       VALUES ($1, 'LEGACY-LEN-BOX', 'Patch Box', 'Boite Patch', 'LENGTH_BASED', 'BOX', false)`,
      [org1Id],
    );
    await expect(pool.query(m2)).rejects.toThrow(/INCOMPATIBLE LEGACY TRACKING\/UOM/);
    await pool.query(`DELETE FROM inventory_catalog_items WHERE sku = 'LEGACY-LEN-BOX'`);
    expect(await trackingModeColumnExists()).toBe(true);
  });

  it('applies 0002 with a consistent mapping and preserves mapped and unambiguous inventory', async () => {
    await pool.query(m2);
    const res = await pool.query(
      `SELECT sku, quantity_basis, unit_of_measure, is_consumable FROM inventory_catalog_items ORDER BY sku`,
    );
    const bySku = Object.fromEntries(res.rows.map((r) => [r.sku, r]));
    expect(bySku['LEGACY-DRUM']).toMatchObject({ quantity_basis: 'COUNT', unit_of_measure: 'DRUM' });
    expect(bySku['LEGACY-LEN']).toMatchObject({ quantity_basis: 'LENGTH', unit_of_measure: 'METER', is_consumable: true });
    const mapping = await pool.query(`SELECT legacy_tracking_mode, legacy_unit_of_measure FROM inventory_uom_migration_mappings WHERE sku = 'LEGACY-DRUM'`);
    expect(mapping.rows[0]).toEqual({ legacy_tracking_mode: 'BULK', legacy_unit_of_measure: 'DRUM' });
    expect(await trackingModeColumnExists()).toBe(false);
  });

  it('aligns ci_reference_seq above 00000000050 and enforces allocation, immutability, hard-delete and non-reuse', async () => {
    const [ci1] = await db
      .insert(schema.configurationItems)
      .values({
        organisationId: org1Id,
        assetDomain: 'OPERATIONAL_ASSET',
        name: 'Allocated Router 1',
        categoryId: catOpId,
        subcategoryId: subOpId,
        ciClassId: clsOpId,
        businessPillarId: pillar1Id,
      })
      .returning({ id: schema.configurationItems.id, ciReference: schema.configurationItems.ciReference });
    expect(ci1.ciReference).toBe('00000000051');

    await expect(
      pool.query(
        `INSERT INTO configuration_items (organisation_id, ci_reference, asset_domain, name, category_id, subcategory_id, ci_class_id, business_pillar_id)
         VALUES ($1, '00000000999', 'OPERATIONAL_ASSET', 'Manual Ref', $2, $3, $4, $5)`,
        [org1Id, catOpId, subOpId, clsOpId, pillar1Id],
      ),
    ).rejects.toThrow(/Manual ci_reference assignment is forbidden/);

    await expect(
      pool.query(`UPDATE configuration_items SET ci_reference = '00000000888' WHERE id = $1`, [ci1.id]),
    ).rejects.toThrow(/immutable/);

    await expect(pool.query(`DELETE FROM configuration_items WHERE id = $1`, [ci1.id])).rejects.toThrow(
      /Hard delete of configuration_items is forbidden/,
    );

    await pool.query(`UPDATE configuration_items SET status = 'RETIRED', deleted_at = now() WHERE id = $1`, [ci1.id]);
    const [ci2] = await db
      .insert(schema.configurationItems)
      .values({
        organisationId: org1Id,
        assetDomain: 'IT_EQUIPMENT',
        name: 'Corporate Laptop',
        categoryId: catItId,
        subcategoryId: subItId,
        ciClassId: clsItId,
        businessPillarId: null,
      })
      .returning({ ciReference: schema.configurationItems.ciReference });
    expect(ci2.ciReference).toBe('00000000052');
  });

  it('enforces primary-pillar protection, cross-org rejection and taxonomy hierarchy', async () => {
    const [org1Ci] = await db
      .insert(schema.configurationItems)
      .values({
        organisationId: org1Id,
        assetDomain: 'OPERATIONAL_ASSET',
        name: 'Org1 CI',
        categoryId: catOpId,
        subcategoryId: subOpId,
        ciClassId: clsOpId,
        businessPillarId: pillar1Id,
      })
      .returning({ id: schema.configurationItems.id });
    const [org2Ci] = await db
      .insert(schema.configurationItems)
      .values({
        organisationId: org2Id,
        assetDomain: 'OPERATIONAL_ASSET',
        name: 'Org2 CI',
        categoryId: org2CatId,
        subcategoryId: org2SubId,
        ciClassId: org2ClsId,
        businessPillarId: org2PillarId,
      })
      .returning({ id: schema.configurationItems.id });

    await expect(
      pool.query(
        `INSERT INTO ci_business_pillars (ci_id, organisation_id, business_pillar_id, is_primary) VALUES ($1, $2, $3, true)`,
        [org1Ci.id, org1Id, pillar2Id],
      ),
    ).rejects.toThrow(/Cannot directly insert is_primary=true/);

    await expect(
      pool.query(
        `INSERT INTO ci_relationships (organisation_id, source_ci_id, target_ci_id, relationship_type) VALUES ($1, $2, $3, 'CONNECTED_TO')`,
        [org1Id, org1Ci.id, org2Ci.id],
      ),
    ).rejects.toThrow(/fk_ci_rel_target_org/);

    await expect(
      pool.query(
        `INSERT INTO configuration_items (organisation_id, asset_domain, name, category_id, subcategory_id, ci_class_id, business_pillar_id)
         VALUES ($1, 'OPERATIONAL_ASSET', 'Bad Hierarchy', $2, $3, $4, $5)`,
        [org1Id, catOpId, otherSubId, clsOpId, pillar1Id],
      ),
    ).rejects.toThrow(/fk_ci_subcategory_cat_org/);
  });

  it('rejects incompatible inventory quantity_basis + unit_of_measure combinations', async () => {
    await expect(
      pool.query(
        `INSERT INTO inventory_catalog_items (organisation_id, sku, name_en, name_fr, quantity_basis, unit_of_measure)
         VALUES ($1, 'BAD-DIM', 'Bad', 'Bad', 'WEIGHT', 'METER')`,
        [org1Id],
      ),
    ).rejects.toThrow(/chk_inventory_basis_uom_compatible/);
  });
});
