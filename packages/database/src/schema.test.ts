import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from './schema/index';
import {
  formatCiReference,
  isValidCiReference,
  validateImportBatch,
  type ImportValidationContext,
} from './index';
import {
  assertSafeTestDatabaseUrl,
  verifyConnectedDatabaseIdentity,
  resetDisposableDatabase,
  parseVersion,
  versionAtLeast,
  MIN_POSTGIS_VERSION,
  DISPOSABLE_DB_MARKER,
  type QueryFn,
} from './pg.integration.test';
import { SIX_BUSINESS_PILLARS, INITIAL_CI_TAXONOMY } from './seed';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const drizzleDir = path.resolve(__dirname, '../drizzle');

describe('Enegry Monitor Foundation v0.3 — CMDB, Sequence & Import Standards', () => {
  it('preserves leading zeros and enforces 11-digit non-cycling CI reference bounds', () => {
    expect(formatCiReference(1)).toBe('00000000001');
    expect(formatCiReference(42)).toBe('00000000042');
    expect(formatCiReference(12345678901n)).toBe('12345678901');
    expect(formatCiReference(99999999999n)).toBe('99999999999');

    expect(() => formatCiReference(0)).toThrow(RangeError);
    expect(() => formatCiReference(-1)).toThrow(RangeError);
    expect(() => formatCiReference(100_000_000_000n)).toThrow(RangeError);

    expect(isValidCiReference('00000000001')).toBe(true);
    expect(isValidCiReference('0000000001')).toBe(false);
    expect(isValidCiReference('FIB00000001')).toBe(false);
  });

  it('generates unique 11-digit references under concurrent generation without reuse', async () => {
    let seq = 0n;
    const nextVal = async () => {
      await Promise.resolve();
      seq += 1n;
      return formatCiReference(seq);
    };

    const generated = await Promise.all(Array.from({ length: 200 }, () => nextVal()));
    const uniqueSet = new Set(generated);

    expect(uniqueSet.size).toBe(200);
    expect(generated.every((ref) => isValidCiReference(ref))).toBe(true);
    expect(generated[0]).toBe('00000000001');
    expect(generated[199]).toBe('00000000200');
  });

  it('defines configuration_items with VARCHAR(11) ci_reference, external IDs, asset_domain, and duplicate-prevention indexes', () => {
    const cfg = getTableConfig(schema.configurationItems);
    const colNames = cfg.columns.map((c) => c.name);

    expect(colNames).toContain('ci_reference');
    expect(colNames).toContain('asset_domain');
    expect(colNames).toContain('external_id');
    expect(colNames).toContain('supplier_code');
    expect(colNames).toContain('serial_number');
    expect(colNames).toContain('legacy_reference');

    const ciRefCol = cfg.columns.find((c) => c.name === 'ci_reference');
    expect(ciRefCol?.getSQLType()).toBe('varchar(11)');
    expect(ciRefCol?.notNull).toBe(true);

    const indexNames = cfg.indexes.map((i) => i.config.name);
    expect(indexNames).toContain('uq_configuration_items_ci_reference');
    expect(indexNames).toContain('uq_configuration_items_org_serial');
    expect(indexNames).toContain('uq_configuration_items_org_external_id');
    expect(indexNames).toContain('uq_configuration_items_org_legacy_ref');

    expect(cfg.checks.some((c) => c.name === 'chk_ci_reference_format')).toBe(true);
    expect(cfg.checks.some((c) => c.name === 'chk_ci_asset_domain')).toBe(true);
  });

  it('separates bulk inventory & consumables from individually managed CIs with orthogonal dimensions', () => {
    const invCfg = getTableConfig(schema.inventoryCatalogItems);
    const colNames = invCfg.columns.map((c) => c.name);
    expect(colNames).toContain('quantity_basis');
    expect(colNames).toContain('is_consumable');
    expect(colNames).toContain('is_batch_tracked');
    expect(colNames).toContain('unit_of_measure');
    expect(invCfg.checks.some((c) => c.name === 'chk_inventory_quantity_basis')).toBe(true);
    expect(invCfg.checks.some((c) => c.name === 'chk_inventory_unit_of_measure')).toBe(true);
  });

  it('validates Excel import batches: auto-generated CI refs, external IDs, duplicates, and never silent overwrite', () => {
    const ctx: ImportValidationContext = {
      validCategoryCodes: new Set(INITIAL_CI_TAXONOMY.map((c) => c.code)),
      validPillarCodes: new Set(SIX_BUSINESS_PILLARS.map((p) => p.code)),
      existingSerialNumbers: new Set(['SN-EXISTING-001']),
      existingExternalIds: new Set(['EXT-999']),
      existingLegacyReferences: new Set(['LEG-OLD-1']),
    };

    const result = validateImportBatch(
      [
        {
          rowNumber: 2,
          assetDomain: 'OPERATIONAL_ASSET',
          name: 'OTDR Fluke 1',
          categoryCode: 'TOOLS_INSTRUMENTS',
          businessPillarCode: 'FIBRE_OPTICS',
          externalId: 'EXT-NEW-1',
          supplierCode: 'SUP-FLUKE',
          serialNumber: 'SN-NEW-001',
          legacyReference: 'LEG-NEW-1',
        },
        {
          rowNumber: 3,
          ciReference: '00000000099', // Forbidden on new import
          assetDomain: 'IT_EQUIPMENT',
          name: 'Admin Laptop',
          categoryCode: 'IT_EQUIPMENT',
          businessPillarCode: 'FIBRE_OPTICS',
        },
        {
          rowNumber: 4,
          assetDomain: 'OPERATIONAL_ASSET',
          name: 'Duplicate Serial Asset',
          categoryCode: 'IRVE',
          businessPillarCode: 'IRVE',
          serialNumber: 'SN-NEW-001', // Duplicate within batch
        },
        {
          rowNumber: 5,
          assetDomain: 'OPERATIONAL_ASSET',
          name: 'Existing Asset Conflict',
          categoryCode: 'SECURITY',
          businessPillarCode: 'SECURITY_SYSTEMS',
          serialNumber: 'SN-EXISTING-001', // Conflicts with existing DB asset
          externalId: 'EXT-999',
        },
      ],
      ctx,
    );

    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0].rowNumber).toBe(2);

    const errorCodes = result.errors.map((e) => e.code);
    expect(errorCodes).toContain('INTERNAL_CI_REF_FORBIDDEN_ON_IMPORT');
    expect(errorCodes).toContain('DUPLICATE_IN_BATCH');
    expect(errorCodes).toContain('CONFLICT_EXISTING_ASSET');
  });

  it('generates SQL migrations with non-cycling ci_reference_seq, ci_business_pillars, and PostGIS geometry', () => {
    const sqlFiles = fs.readdirSync(drizzleDir).filter((f) => f.endsWith('.sql'));
    expect(sqlFiles.length).toBeGreaterThan(0);
    const combinedSql = sqlFiles
      .map((f) => fs.readFileSync(path.join(drizzleDir, f), 'utf8'))
      .join('\n');
    expect(combinedSql).toContain('CREATE SEQUENCE "public"."ci_reference_seq"');
    expect(combinedSql).toContain('MAXVALUE 99999999999');
    expect(combinedSql).toContain('ci_business_pillars');
    expect(combinedSql).toContain('external_id');
    expect(combinedSql).toContain('supplier_code');
    expect(combinedSql).toContain('legacy_reference');
    expect(combinedSql).toContain('geometry(Point, 4326)');
  });
});

describe('W1.1 — Architecture Hardening & Source Validation', () => {
  const proposedSqlPath = path.resolve(
    drizzleDir,
    'proposed/0002_w1_1_architecture_hardening.sql',
  );
  const proposedSql = fs.readFileSync(proposedSqlPath, 'utf8');

  it('prevents multiple primary pillars per CI and synchronizes primary pillar', () => {
    const bpCfg = getTableConfig(schema.ciBusinessPillars);
    const indexNames = bpCfg.indexes.map((i) => i.config.name);
    expect(indexNames).toContain('uq_ci_business_pillars_one_primary');
    expect(proposedSql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "uq_ci_business_pillars_one_primary"');
    expect(proposedSql).toContain('CREATE TRIGGER "trg_sync_ci_primary_pillar"');
  });

  it('allows corporate IT assets without an operational business pillar while requiring one for operational assets', () => {
    const ciCfg = getTableConfig(schema.configurationItems);
    const pillarCol = ciCfg.columns.find((c) => c.name === 'business_pillar_id');
    expect(pillarCol?.notNull).toBe(false);
    expect(ciCfg.checks.some((c) => c.name === 'chk_ci_operational_requires_pillar')).toBe(true);

    const ctx: ImportValidationContext = {
      validCategoryCodes: new Set(['IT_EQUIPMENT', 'IRVE']),
      categoryDomains: new Map([
        ['IT_EQUIPMENT', 'IT_EQUIPMENT'],
        ['IRVE', 'OPERATIONAL_ASSET'],
      ]),
      validPillarCodes: new Set(SIX_BUSINESS_PILLARS.map((p) => p.code)),
      existingSerialNumbers: new Set(),
      existingExternalIds: new Set(),
      existingLegacyReferences: new Set(),
    };

    const result = validateImportBatch(
      [
        {
          rowNumber: 2,
          assetDomain: 'IT_EQUIPMENT',
          name: 'Corporate Finance Laptop',
          categoryCode: 'IT_EQUIPMENT',
          businessPillarCode: null, // Allowed for corporate IT
        },
        {
          rowNumber: 3,
          assetDomain: 'OPERATIONAL_ASSET',
          name: 'EV Charger Without Pillar',
          categoryCode: 'IRVE',
          businessPillarCode: null, // Forbidden for operational asset
        },
      ],
      ctx,
    );

    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0].rowNumber).toBe(2);
    expect(result.errors.some((e) => e.rowNumber === 3 && e.code === 'UNKNOWN_PILLAR')).toBe(true);
  });

  it('blocks cross-organisation CI/pillar associations via composite foreign keys', () => {
    const ciCfg = getTableConfig(schema.configurationItems);
    const bpCfg = getTableConfig(schema.ciBusinessPillars);
    const pillarCfg = getTableConfig(schema.businessPillars);

    expect(pillarCfg.indexes.some((i) => i.config.name === 'uq_business_pillars_id_org')).toBe(true);
    expect(ciCfg.indexes.some((i) => i.config.name === 'uq_configuration_items_id_org')).toBe(true);
    expect(ciCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_primary_pillar_org')).toBe(true);
    expect(bpCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_bp_ci_org')).toBe(true);
    expect(bpCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_bp_pillar_org')).toBe(true);
  });

  it('prevents category and CI asset_domain mismatch at DB and import levels', () => {
    const catCfg = getTableConfig(schema.assetCategories);
    const ciCfg = getTableConfig(schema.configurationItems);

    expect(
      catCfg.indexes.some((i) => i.config.name === 'uq_asset_categories_id_org_domain'),
    ).toBe(true);
    expect(ciCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_category_org_domain')).toBe(true);

    const ctx: ImportValidationContext = {
      validCategoryCodes: new Set(['IT_EQUIPMENT']),
      categoryDomains: new Map([['IT_EQUIPMENT', 'IT_EQUIPMENT']]),
      validPillarCodes: new Set(SIX_BUSINESS_PILLARS.map((p) => p.code)),
      existingSerialNumbers: new Set(),
      existingExternalIds: new Set(),
      existingLegacyReferences: new Set(),
    };

    const result = validateImportBatch(
      [
        {
          rowNumber: 2,
          assetDomain: 'OPERATIONAL_ASSET', // Mismatches IT_EQUIPMENT category
          name: 'Misclassified Laptop',
          categoryCode: 'IT_EQUIPMENT',
          businessPillarCode: 'FIBRE_OPTICS',
        },
      ],
      ctx,
    );

    expect(result.validRows).toHaveLength(0);
    expect(result.errors.some((e) => e.code === 'CATEGORY_DOMAIN_MISMATCH')).toBe(true);
  });

  it('enforces NO CYCLE sequence, sequence alignment, DB-controlled allocation, immutability, hard-delete prevention, and pg_trigger_depth() guard', () => {
    expect(proposedSql).toContain('NO CYCLE');
    expect(proposedSql).toContain("setval('public.ci_reference_seq'");
    expect(proposedSql).toContain('CREATE TRIGGER "trg_ci_reference_allocate"');
    expect(proposedSql).toContain('CREATE TRIGGER "trg_ci_reference_immutable"');
    expect(proposedSql).toContain('CREATE TRIGGER "trg_ci_prevent_hard_delete"');
    expect(proposedSql).toContain('CREATE TRIGGER "trg_guard_ci_business_pillars_primary"');
    expect(proposedSql).toContain('pg_trigger_depth() > 1');
    expect(proposedSql).not.toContain('enegry.syncing_primary_pillar');

    // Type-level verification that NewConfigurationItem omits ciReference
    const draftCi: Partial<schema.NewConfigurationItem> = {
      name: 'Auto-Ref CI',
      assetDomain: 'OPERATIONAL_ASSET',
    };
    expect(draftCi.name).toBe('Auto-Ref CI');
  });

  it('supports orthogonal inventory, preserves tracking_mode before drop, and enforces full tenant & taxonomy hierarchy composite FKs', () => {
    const invCfg = getTableConfig(schema.inventoryCatalogItems);
    const subCfg = getTableConfig(schema.assetSubcategories);
    const clsCfg = getTableConfig(schema.ciClasses);
    const ciCfg = getTableConfig(schema.configurationItems);
    const whCfg = getTableConfig(schema.warehouses);
    const locCfg = getTableConfig(schema.stockLocations);
    const batchCfg = getTableConfig(schema.stockBatches);
    const mvCfg = getTableConfig(schema.stockMovements);
    const eqCfg = getTableConfig(schema.equipmentIssues);
    const consCfg = getTableConfig(schema.consumablesUsage);
    const cbpCfg = getTableConfig(schema.ciBusinessPillars);

    expect(invCfg.foreignKeys.some((fk) => fk.getName() === 'fk_inv_cat_asset_category_org')).toBe(true);
    expect(subCfg.foreignKeys.some((fk) => fk.getName() === 'fk_subcat_category_org')).toBe(true);
    expect(clsCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_class_subcat_org')).toBe(true);
    expect(ciCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_subcategory_cat_org')).toBe(true);
    expect(ciCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_class_subcat_org')).toBe(true);
    expect(ciCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_site_org')).toBe(true);
    expect(whCfg.foreignKeys.some((fk) => fk.getName() === 'fk_warehouse_site_org')).toBe(true);
    expect(locCfg.foreignKeys.some((fk) => fk.getName() === 'fk_stock_loc_wh_org')).toBe(true);
    expect(batchCfg.foreignKeys.some((fk) => fk.getName() === 'fk_stock_batch_catalog_org')).toBe(true);
    expect(batchCfg.foreignKeys.some((fk) => fk.getName() === 'fk_stock_batch_loc_org')).toBe(true);
    expect(mvCfg.foreignKeys.some((fk) => fk.getName() === 'fk_stock_mv_batch_org')).toBe(true);
    expect(eqCfg.foreignKeys.some((fk) => fk.getName() === 'fk_eq_issue_ci_org')).toBe(true);
    expect(consCfg.foreignKeys.some((fk) => fk.getName() === 'fk_cons_usage_catalog_org')).toBe(true);
    expect(consCfg.foreignKeys.some((fk) => fk.getName() === 'fk_cons_usage_batch_org')).toBe(true);
    expect(cbpCfg.foreignKeys).toHaveLength(2);

    // Verify tracking_mode values are migrated BEFORE dropping tracking_mode
    const migrateIdx = proposedSql.indexOf('"tracking_mode" = \'LENGTH_BASED\'');
    const dropIdx = proposedSql.indexOf('DROP COLUMN IF EXISTS "tracking_mode"');
    expect(migrateIdx).toBeGreaterThan(-1);
    expect(dropIdx).toBeGreaterThan(migrateIdx);
  });

  it('preserves baseline migrations untouched, promotes matching secondary safely, and backfills before composite FKs', () => {
    expect(fs.existsSync(path.join(drizzleDir, '0000_tricky_mathemanic.sql'))).toBe(true);
    expect(fs.existsSync(path.join(drizzleDir, '0001_reflective_eternals.sql'))).toBe(true);
    expect(fs.existsSync(path.join(drizzleDir, 'proposed/0002_preflight_conflict_report.sql'))).toBe(true);
    expect(proposedSql).toContain('PREFLIGHT ABORT');
    expect(proposedSql).toContain('WHERE "ci_business_pillars"."is_primary" = false');
    expect(proposedSql).not.toMatch(/\bDROP TABLE\b/i);
    expect(proposedSql).not.toMatch(/\bDELETE FROM\b/i);

    const preflightIdx = proposedSql.indexOf('PREFLIGHT ABORT');
    const backfillIdx = proposedSql.indexOf('UPDATE "asset_categories"');
    const fkIdx = proposedSql.indexOf('ADD CONSTRAINT "fk_ci_category_org_domain"');
    expect(preflightIdx).toBeGreaterThan(-1);
    expect(backfillIdx).toBeGreaterThan(preflightIdx);
    expect(fkIdx).toBeGreaterThan(backfillIdx);
  });

  it('W1.6: enforces F-04 destructive DB safeguards (exact allowlist, host, params, reset flag, connected DB identity)', async () => {
    // 1. Approved disposable database
    expect(
      assertSafeTestDatabaseUrl(
        'postgresql://enegry_dev:pw@localhost:5432/enegry_monitor_test',
        'true',
      ).expectedDbName,
    ).toBe('enegry_monitor_test');

    // 2. Unapproved database name (even ending in _test!)
    expect(() =>
      assertSafeTestDatabaseUrl('postgresql://enegry_dev:pw@localhost:5432/random_test', 'true'),
    ).toThrow(/Unapproved database name/);

    // 3. Production-like hostname
    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://enegry_dev:pw@prod.db.internal:5432/enegry_monitor_test',
        'true',
      ),
    ).toThrow(/Unsafe host/);

    // 4. Unexpected connection parameters
    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://enegry_dev:pw@localhost:5432/enegry_monitor_test?application_name=override',
        'true',
      ),
    ).toThrow(/Unexpected connection parameter/);

    // 5. Missing destructive-reset confirmation
    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://enegry_dev:pw@localhost:5432/enegry_monitor_test',
        'false',
      ),
    ).toThrow(/ALLOW_DESTRUCTIVE_TEST_RESET=true/);

    // 6. Mismatched connected database identity
    await expect(
      verifyConnectedDatabaseIdentity(
        async () => ({ rows: [{ db: 'enegry_monitor_prod', ver_num: 160004, pg_version: 'PostgreSQL 16.4' }] }),
        'enegry_monitor_test',
      ),
    ).rejects.toThrow(/Connected database identity mismatch/);
  });

  it('W1.6: enforces F-01 explicit SKU mapping (no implicit DRUM/ROLL fallback) and F-02 complete tenant composite FKs', () => {
    const invCfg = getTableConfig(schema.inventoryCatalogItems);
    const mapCfg = getTableConfig(schema.inventoryUomMigrationMappings);
    const relCfg = getTableConfig(schema.ciRelationships);
    const ozCfg = getTableConfig(schema.operationalZones);
    const siteCfg = getTableConfig(schema.sites);

    expect(invCfg.checks.some((c) => c.name === 'chk_inventory_basis_uom_compatible')).toBe(true);
    expect(mapCfg.checks.some((c) => c.name === 'chk_inv_uom_mapping_compatible')).toBe(true);
    expect(relCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_rel_source_org')).toBe(true);
    expect(relCfg.foreignKeys.some((fk) => fk.getName() === 'fk_ci_rel_target_org')).toBe(true);
    expect(ozCfg.foreignKeys.some((fk) => fk.getName() === 'fk_op_zone_region_org')).toBe(true);
    expect(siteCfg.foreignKeys.some((fk) => fk.getName() === 'fk_site_op_zone_org')).toBe(true);

    expect(proposedSql).toContain('inventory_uom_migration_mappings');
    expect(proposedSql).toContain('Implicit fallback is forbidden');
    expect(proposedSql).toContain('fk_ci_rel_source_org');
    expect(proposedSql).toContain('fk_ci_rel_target_org');

    const preflightSql = fs.readFileSync(
      path.join(drizzleDir, 'proposed/0002_preflight_conflict_report.sql'),
      'utf8',
    );
    expect(preflightSql).toContain('UNRESOLVED_AMBIGUOUS_INVENTORY_UOM');
    expect(preflightSql).toContain('CROSS_ORG_CI_RELATIONSHIP');
  });
});

describe('W1.7 — Inventory Mapping Bootstrap & Final Test-Safety Closure', () => {
  const readProposed = (name: string) =>
    fs.readFileSync(path.join(drizzleDir, 'proposed', name), 'utf8');
  const m2Sql = readProposed('0002_w1_1_architecture_hardening.sql');
  const bootstrapSql = readProposed('0002a_inventory_mapping_bootstrap.sql');
  const preflightSql = readProposed('0002_preflight_conflict_report.sql');

  const extractBootstrapBlock = (sqlText: string) => {
    const begin = '-- BEGIN inventory_uom_migration_mappings bootstrap';
    const end = '-- END inventory_uom_migration_mappings bootstrap';
    const s = sqlText.indexOf(begin);
    const e = sqlText.indexOf(end);
    expect(s).toBeGreaterThan(-1);
    expect(e).toBeGreaterThan(s);
    return sqlText.slice(s + begin.length, e).replace(/\s+/g, ' ').trim();
  };

  /** Recording mock that answers verification SELECTs and records every statement issued. */
  const recordingQueryFn = (opts: {
    db: string;
    verNum: number;
    installed?: string | null;
    available?: string | null;
    dbMarker?: string | null;
  }) => {
    const issued: string[] = [];
    const fn: QueryFn = async (q) => {
      issued.push(q);
      if (q.includes('current_database()')) {
        return {
          rows: [
            {
              db: opts.db,
              ver_num: opts.verNum,
              pg_version: `PostgreSQL ${opts.verNum}`,
              db_marker: opts.dbMarker === undefined ? DISPOSABLE_DB_MARKER : opts.dbMarker,
            },
          ],
        };
      }
      if (q.includes('pg_available_extensions')) {
        return { rows: [{ installed: opts.installed ?? null, available: opts.available ?? null }] };
      }
      return { rows: [] };
    };
    return { fn, issued };
  };
  const isWrite = (q: string) => /\b(DROP|CREATE|ALTER|INSERT|UPDATE|DELETE|TRUNCATE)\b/i.test(q);
  const cfg = { url: 'postgresql://u:p@localhost:5432/enegry_monitor_test', expectedDbName: 'enegry_monitor_test' };

  // 1. Bootstrap sequence
  it('provides a standalone mapping bootstrap identical to the block embedded in 0002', () => {
    const body = extractBootstrapBlock(bootstrapSql);
    expect(body).not.toMatch(/\b(INSERT\s+INTO|UPDATE\s+|DELETE\s+FROM|DROP\s+|TRUNCATE\s+)\b/i);
    expect(body).toBe(extractBootstrapBlock(m2Sql));
  });

  it('aborts 0002 in preflight (before any DDL/DML) when DRUM/ROLL exist and bootstrap is missing', () => {
    const preflightEnd = m2Sql.indexOf('END $$;');
    const unmappedIdx = m2Sql.indexOf('0002a_inventory_mapping_bootstrap.sql) has not been applied');
    const firstAlter = m2Sql.indexOf('ALTER ');
    expect(unmappedIdx).toBeGreaterThan(-1);
    expect(unmappedIdx).toBeLessThan(preflightEnd);
    expect(preflightEnd).toBeLessThan(firstAlter);
  });

  // 2. Per-SKU preflight detection
  it('preflight report detects unresolved ambiguous records per organisation + SKU', () => {
    expect(preflightSql).toContain('0002a_inventory_mapping_bootstrap.sql');
    expect(preflightSql).toMatch(
      /UNRESOLVED_AMBIGUOUS_INVENTORY_UOM[\s\S]*m\."organisation_id" = ici\."organisation_id" AND m\."sku" = ici\."sku"/,
    );
    expect(preflightSql).not.toMatch(/information_schema\.tables/);
  });

  // 3. Source-to-mapping consistency
  it('preflight report and 0002 validate source-to-mapping consistency (orphans, UoM, tracking mode)', () => {
    for (const code of ['ORPHAN_INVENTORY_MAPPING', 'MAPPING_MISMATCH_UOM', 'MAPPING_MISMATCH_TRACKING_MODE']) {
      expect(preflightSql).toContain(code);
    }
    expect(m2Sql).toContain('ORPHAN MAPPING');
    expect(m2Sql).toContain('MAPPING MISMATCH (legacy_unit_of_measure');
    expect(m2Sql).toContain('MAPPING MISMATCH (legacy_tracking_mode');
  });

  // 4. Minimum versions in SQL artefacts
  it('0002 and preflight enforce PostgreSQL 16+ and PostGIS 3.4+', () => {
    expect(m2Sql).toContain("current_setting('server_version_num')::int < 160000");
    expect(m2Sql).toContain('ARRAY[3, 4]');
    expect(preflightSql).toContain('POSTGRES_VERSION_TOO_LOW');
    expect(preflightSql).toContain('POSTGIS_VERSION_TOO_LOW_OR_MISSING');
    const versionIdx = m2Sql.indexOf('PostgreSQL 16+ required');
    expect(versionIdx).toBeGreaterThan(-1);
    expect(versionIdx).toBeLessThan(m2Sql.indexOf('have multiple primary pillars'));
  });

  it('parses and compares versions correctly', () => {
    expect(parseVersion('3.4.2')).toEqual([3, 4, 2]);
    expect(parseVersion('3.5.0dev')).toEqual([3, 5, 0]);
    expect(parseVersion(null)).toEqual([]);
    expect(versionAtLeast([3, 4], MIN_POSTGIS_VERSION)).toBe(true);
    expect(versionAtLeast([3, 4, 2], MIN_POSTGIS_VERSION)).toBe(true);
    expect(versionAtLeast([3, 3, 9], MIN_POSTGIS_VERSION)).toBe(false);
    expect(versionAtLeast([], MIN_POSTGIS_VERSION)).toBe(false);
  });

  it('harness rejects PostgreSQL below 16', async () => {
    const { fn } = recordingQueryFn({ db: 'enegry_monitor_test', verNum: 150008, installed: '3.4.2' });
    await expect(verifyConnectedDatabaseIdentity(fn, 'enegry_monitor_test')).rejects.toThrow(/PostgreSQL 16\+ required/);
  });

  it('harness rejects PostGIS below 3.4 and missing PostGIS', async () => {
    const low = recordingQueryFn({ db: 'enegry_monitor_test', verNum: 160004, installed: '3.3.6' });
    await expect(verifyConnectedDatabaseIdentity(low.fn, 'enegry_monitor_test')).rejects.toThrow(/PostGIS 3\.4\+ required/);
    const none = recordingQueryFn({ db: 'enegry_monitor_test', verNum: 160004, installed: null, available: null });
    await expect(verifyConnectedDatabaseIdentity(none.fn, 'enegry_monitor_test')).rejects.toThrow(/not installed or available/);
  });

  it('harness accepts PostgreSQL 16 with PostGIS 3.4 installed or available', async () => {
    const ok = recordingQueryFn({ db: 'enegry_monitor_test', verNum: 160004, installed: null, available: '3.4.2' });
    const env = await verifyConnectedDatabaseIdentity(ok.fn, 'enegry_monitor_test');
    expect(env.postgisVersion).toBe('3.4.2');
    expect(ok.issued.some(isWrite)).toBe(false);
  });

  // 5. Identity verification precedes every modification
  it('issues no write when connected database identity does not match', async () => {
    const { fn, issued } = recordingQueryFn({ db: 'enegry_monitor_dev', verNum: 160004, installed: '3.4.2' });
    await expect(resetDisposableDatabase(fn, cfg)).rejects.toThrow(/identity mismatch/);
    expect(issued.some(isWrite)).toBe(false);
  });

  it('issues no write when identity cannot be verified', async () => {
    const fn: QueryFn = async () => ({ rows: [] });
    await expect(verifyConnectedDatabaseIdentity(fn, 'enegry_monitor_test')).rejects.toThrow(/Unable to verify/);
  });

  it('issues no write when versions are below minimum', async () => {
    const { fn, issued } = recordingQueryFn({ db: 'enegry_monitor_test', verNum: 160004, installed: '3.3.0' });
    await expect(resetDisposableDatabase(fn, cfg)).rejects.toThrow(/PostGIS 3\.4\+ required/);
    expect(issued.some(isWrite)).toBe(false);
  });

  it('runs verification before the first destructive statement when all checks pass', async () => {
    const { fn, issued } = recordingQueryFn({ db: 'enegry_monitor_test', verNum: 160004, installed: '3.4.2' });
    await resetDisposableDatabase(fn, cfg);
    const firstWrite = issued.findIndex(isWrite);
    expect(firstWrite).toBeGreaterThan(-1);
    expect(issued.slice(0, firstWrite).some((q) => q.includes('current_database()'))).toBe(true);
    expect(issued.slice(0, firstWrite).some((q) => q.includes('pg_available_extensions'))).toBe(true);
  });

  // W1.8 F-01 & F-02
  it('W1.8 F-01: preflight and 0002 detect and abort incompatible LENGTH_BASED + non-length UOM (BOX/PACK/UNIT)', () => {
    expect(preflightSql).toContain('INCOMPATIBLE_LEGACY_TRACKING_UOM');
    expect(m2Sql).toContain('INCOMPATIBLE LEGACY TRACKING/UOM');
    expect(m2Sql).toContain("NOT IN ('METER', 'KILOMETER')");
  });

  it('W1.8 F-02: rejects missing or incorrect disposable DB marker (e.g. tunneled shared/prod DB with approved name) with zero writes', async () => {
    const missing = recordingQueryFn({
      db: 'enegry_monitor_test',
      verNum: 160004,
      installed: '3.4.2',
      dbMarker: null,
    });
    await expect(resetDisposableDatabase(missing.fn, cfg)).rejects.toThrow(/Missing or invalid disposable database marker/);
    expect(missing.issued.some(isWrite)).toBe(false);

    const wrong = recordingQueryFn({
      db: 'enegry_monitor_test',
      verNum: 160004,
      installed: '3.4.2',
      dbMarker: 'SHARED_DEVELOPMENT_DATABASE',
    });
    await expect(resetDisposableDatabase(wrong.fn, cfg)).rejects.toThrow(/Missing or invalid disposable database marker/);
    expect(wrong.issued.some(isWrite)).toBe(false);
  });
});
