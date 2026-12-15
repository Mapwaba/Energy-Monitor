-- =============================================================================
-- ENEGRY MONITOR — W1.7 READ-ONLY BACKFILL PREFLIGHT & CONFLICT REPORT
-- Prerequisite: 0002a_inventory_mapping_bootstrap.sql applied (additive, empty table).
-- Run BEFORE applying proposed migration 0002_w1_1_architecture_hardening.sql.
-- Safe to run repeatedly; performs zero writes. Migration may proceed only when
-- this report returns ZERO rows.
-- =============================================================================

-- 1. CIs with multiple primary pillars in ci_business_pillars
SELECT
  'MULTIPLE_PRIMARY_PILLARS' AS conflict_type,
  ci_id::text AS record_id,
  count(*)::text AS detail
FROM "ci_business_pillars"
WHERE "is_primary" = true
GROUP BY "ci_id"
HAVING count(*) > 1

UNION ALL

-- 2. Primary pillar drift between configuration_items and ci_business_pillars
SELECT
  'PRIMARY_PILLAR_CONFLICT',
  ci."id"::text,
  format('ci.business_pillar_id=%s vs cbp.business_pillar_id=%s', ci."business_pillar_id", cbp."business_pillar_id")
FROM "configuration_items" ci
JOIN "ci_business_pillars" cbp
  ON cbp."ci_id" = ci."id" AND cbp."is_primary" = true
WHERE ci."business_pillar_id" IS DISTINCT FROM cbp."business_pillar_id"

UNION ALL

-- 3. Cross-organisation CI -> primary pillar
SELECT
  'CROSS_ORG_CI_PILLAR',
  ci."id"::text,
  format('ci.org=%s vs pillar.org=%s', ci."organisation_id", bp."organisation_id")
FROM "configuration_items" ci
JOIN "business_pillars" bp ON bp."id" = ci."business_pillar_id"
WHERE ci."organisation_id" <> bp."organisation_id"

UNION ALL

-- 4. Cross-organisation ci_business_pillars -> business_pillars
SELECT
  'CROSS_ORG_CBP_PILLAR',
  cbp."ci_id"::text,
  format('ci.org=%s vs pillar.org=%s', ci."organisation_id", bp."organisation_id")
FROM "ci_business_pillars" cbp
JOIN "configuration_items" ci ON ci."id" = cbp."ci_id"
JOIN "business_pillars" bp ON bp."id" = cbp."business_pillar_id"
WHERE ci."organisation_id" <> bp."organisation_id"

UNION ALL

-- 5. Taxonomy hierarchy or organisation mismatch (category -> subcategory -> class)
SELECT
  'TAXONOMY_HIERARCHY_OR_ORG_MISMATCH',
  ci."id"::text,
  'CI category/subcategory/class hierarchy or organisation mismatch'
FROM "configuration_items" ci
JOIN "asset_categories" ac ON ac."id" = ci."category_id"
JOIN "asset_subcategories" sub ON sub."id" = ci."subcategory_id"
JOIN "ci_classes" cls ON cls."id" = ci."ci_class_id"
WHERE sub."category_id" <> ci."category_id"
   OR cls."subcategory_id" <> ci."subcategory_id"
   OR ci."organisation_id" <> ac."organisation_id"
   OR ci."organisation_id" <> sub."organisation_id"
   OR ci."organisation_id" <> cls."organisation_id"

UNION ALL

-- 6. Unknown inventory unit_of_measure values
SELECT
  'UNKNOWN_INVENTORY_UOM',
  ici."id"::text,
  format('sku=%s unit_of_measure=%s', ici."sku", ici."unit_of_measure")
FROM "inventory_catalog_items" ici
WHERE ici."unit_of_measure" NOT IN ('UNIT', 'METER', 'KILOMETER', 'BOX', 'ROLL', 'DRUM', 'KILOGRAM', 'LITER', 'PACK')

UNION ALL

-- 7. Per-SKU: ambiguous DRUM / ROLL records without an approved mapping row
SELECT
  'UNRESOLVED_AMBIGUOUS_INVENTORY_UOM',
  ici."id"::text,
  format('org=%s sku=%s unit_of_measure=%s has no row in inventory_uom_migration_mappings', ici."organisation_id", ici."sku", ici."unit_of_measure")
FROM "inventory_catalog_items" ici
WHERE ici."unit_of_measure" IN ('DRUM', 'ROLL')
  AND NOT EXISTS (
    SELECT 1 FROM "inventory_uom_migration_mappings" m
    WHERE m."organisation_id" = ici."organisation_id" AND m."sku" = ici."sku"
  )

UNION ALL

-- 7b. Per-SKU: incompatible legacy LENGTH_BASED + non-length UOM (e.g. BOX, PACK, UNIT) without approved mapping
SELECT
  'INCOMPATIBLE_LEGACY_TRACKING_UOM',
  ici."id"::text,
  format('org=%s sku=%s tracking_mode=%s unit_of_measure=%s requires explicit SKU mapping', ici."organisation_id", ici."sku", ici."tracking_mode", ici."unit_of_measure")
FROM "inventory_catalog_items" ici
WHERE ici."tracking_mode" = 'LENGTH_BASED'
  AND ici."unit_of_measure" NOT IN ('METER', 'KILOMETER')
  AND NOT EXISTS (
    SELECT 1 FROM "inventory_uom_migration_mappings" m
    WHERE m."organisation_id" = ici."organisation_id" AND m."sku" = ici."sku"
  )

UNION ALL

-- 8. Orphan mapping rows (no source SKU in the same organisation)
SELECT
  'ORPHAN_INVENTORY_MAPPING',
  m."id"::text,
  format('org=%s sku=%s has no matching inventory_catalog_items row', m."organisation_id", m."sku")
FROM "inventory_uom_migration_mappings" m
WHERE NOT EXISTS (
  SELECT 1 FROM "inventory_catalog_items" ici
  WHERE ici."organisation_id" = m."organisation_id" AND ici."sku" = m."sku"
)

UNION ALL

-- 9. Source-to-mapping mismatch: legacy unit of measure
SELECT
  'MAPPING_MISMATCH_UOM',
  m."id"::text,
  format('sku=%s mapping.legacy_unit_of_measure=%s vs source.unit_of_measure=%s', m."sku", m."legacy_unit_of_measure", ici."unit_of_measure")
FROM "inventory_uom_migration_mappings" m
JOIN "inventory_catalog_items" ici
  ON ici."organisation_id" = m."organisation_id" AND ici."sku" = m."sku"
WHERE m."legacy_unit_of_measure" <> ici."unit_of_measure"

UNION ALL

-- 10. Source-to-mapping mismatch: legacy tracking mode (pre-0002 column)
SELECT
  'MAPPING_MISMATCH_TRACKING_MODE',
  m."id"::text,
  format('sku=%s mapping.legacy_tracking_mode=%s vs source.tracking_mode=%s', m."sku", m."legacy_tracking_mode", ici."tracking_mode")
FROM "inventory_uom_migration_mappings" m
JOIN "inventory_catalog_items" ici
  ON ici."organisation_id" = m."organisation_id" AND ici."sku" = m."sku"
WHERE m."legacy_tracking_mode" IS DISTINCT FROM ici."tracking_mode"

UNION ALL

-- 11. Cross-organisation operational_zones -> regions
SELECT
  'CROSS_ORG_OPERATIONAL_ZONE',
  oz."id"::text,
  'operational_zone organisation differs from region organisation'
FROM "operational_zones" oz
JOIN "regions" r ON r."id" = oz."region_id"
WHERE oz."organisation_id" <> r."organisation_id"

UNION ALL

-- 12. Cross-organisation sites -> operational_zones
SELECT
  'CROSS_ORG_SITE',
  s."id"::text,
  'site organisation differs from operational_zone organisation'
FROM "sites" s
JOIN "operational_zones" oz ON oz."id" = s."operational_zone_id"
WHERE s."organisation_id" <> oz."organisation_id"

UNION ALL

-- 13. Cross-organisation ci_relationships
SELECT
  'CROSS_ORG_CI_RELATIONSHIP',
  rel."id"::text,
  'ci_relationships crosses organisation boundary between source and target CI'
FROM "ci_relationships" rel
JOIN "configuration_items" src ON src."id" = rel."source_ci_id"
JOIN "configuration_items" tgt ON tgt."id" = rel."target_ci_id"
WHERE rel."organisation_id" <> src."organisation_id"
   OR rel."organisation_id" <> tgt."organisation_id"

UNION ALL

-- 14. CI reference sequence behind highest issued numeric CI reference (informational; 0002 aligns it)
SELECT
  'CI_SEQUENCE_BEHIND_MAX_REF',
  'ci_reference_seq',
  format('seq_last_value=%s max_ci_ref=%s', s."last_value", m."max_ref")
FROM (SELECT last_value, is_called FROM "public"."ci_reference_seq") s
CROSS JOIN (SELECT COALESCE(MAX("ci_reference"::bigint), 0) AS max_ref FROM "configuration_items") m
WHERE m."max_ref" > CASE WHEN s."is_called" THEN s."last_value" ELSE 0 END

UNION ALL

-- 15. PostgreSQL minimum version (16+)
SELECT
  'POSTGRES_VERSION_TOO_LOW',
  'server',
  current_setting('server_version')
WHERE current_setting('server_version_num')::int < 160000

UNION ALL

-- 16. PostGIS minimum version (3.4+) or not installed
SELECT
  'POSTGIS_VERSION_TOO_LOW_OR_MISSING',
  'postgis',
  COALESCE((SELECT extversion FROM pg_extension WHERE extname = 'postgis'), 'NOT INSTALLED')
WHERE COALESCE(
  string_to_array(
    regexp_replace((SELECT extversion FROM pg_extension WHERE extname = 'postgis'), '[^0-9.].*$', ''),
    '.'
  )::int[],
  ARRAY[0]
) < ARRAY[3, 4];
