-- =============================================================================
-- ENEGRY MONITOR — PROPOSED MIGRATION 0002 (W1.4 Migration Readiness)
-- Status: PROPOSED — DO NOT APPLY UNTIL FORMAL PRE-MIGRATION APPROVAL
-- Preserves 0000_tricky_mathemanic.sql and 0001_reflective_eternals.sql untouched.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Preflight Conflict Checks (Abort Before Any Mutation if Conflicts Exist)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_multi_primary integer;
  v_primary_drift integer;
  v_cross_org     integer;
  v_tax_mismatch  integer;
  v_postgis       text;
BEGIN
  -- W1.7: Enforce minimum PostgreSQL 16 and PostGIS 3.4 before any change
  IF current_setting('server_version_num')::int < 160000 THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: PostgreSQL 16+ required (found %).', current_setting('server_version');
  END IF;
  SELECT extversion INTO v_postgis FROM pg_extension WHERE extname = 'postgis';
  IF v_postgis IS NULL
     OR string_to_array(regexp_replace(v_postgis, '[^0-9.].*$', ''), '.')::int[] < ARRAY[3, 4] THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: PostGIS 3.4+ required (found %).', COALESCE(v_postgis, 'NOT INSTALLED');
  END IF;

  SELECT count(*) INTO v_multi_primary
  FROM (
    SELECT "ci_id"
    FROM "ci_business_pillars"
    WHERE "is_primary" = true
    GROUP BY "ci_id"
    HAVING count(*) > 1
  ) t;
  IF v_multi_primary > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: % CI(s) have multiple primary pillars in ci_business_pillars. Run 0002_preflight_conflict_report.sql.', v_multi_primary;
  END IF;

  SELECT count(*) INTO v_primary_drift
  FROM "configuration_items" ci
  JOIN "ci_business_pillars" cbp
    ON cbp."ci_id" = ci."id" AND cbp."is_primary" = true
  WHERE ci."business_pillar_id" IS DISTINCT FROM cbp."business_pillar_id";
  IF v_primary_drift > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: % CI(s) have conflicting primary pillars between configuration_items and ci_business_pillars. Silent overwrite is forbidden.', v_primary_drift;
  END IF;

  SELECT count(*) INTO v_cross_org
  FROM "ci_business_pillars" cbp
  JOIN "configuration_items" ci ON ci."id" = cbp."ci_id"
  JOIN "business_pillars" bp ON bp."id" = cbp."business_pillar_id"
  WHERE ci."organisation_id" <> bp."organisation_id";
  IF v_cross_org > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: % cross-organisation ci_business_pillars association(s) detected.', v_cross_org;
  END IF;

  SELECT count(*) INTO v_tax_mismatch
  FROM "configuration_items" ci
  JOIN "asset_subcategories" sub ON sub."id" = ci."subcategory_id"
  JOIN "ci_classes" cls ON cls."id" = ci."ci_class_id"
  WHERE sub."category_id" <> ci."category_id"
     OR cls."subcategory_id" <> ci."subcategory_id";
  IF v_tax_mismatch > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: % CI(s) violate category -> subcategory -> class taxonomy hierarchy.', v_tax_mismatch;
  END IF;

  -- F-01 / W1.7 / W1.8: Abort BEFORE any change unless every DRUM/ROLL or incompatible LENGTH_BASED SKU has a consistent approved mapping
  IF (
    EXISTS (
      SELECT 1 FROM "inventory_catalog_items" WHERE "unit_of_measure" IN ('DRUM', 'ROLL')
    )
    OR (
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'inventory_catalog_items' AND column_name = 'tracking_mode'
      )
      AND EXISTS (
        SELECT 1 FROM "inventory_catalog_items"
        WHERE "tracking_mode" = 'LENGTH_BASED' AND "unit_of_measure" NOT IN ('METER', 'KILOMETER')
      )
    )
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'inventory_uom_migration_mappings'
  ) THEN
    RAISE EXCEPTION 'PREFLIGHT ABORT: UNMAPPED DRUM/ROLL or INCOMPATIBLE LEGACY TRACKING/UOM SKU(s) exist and the mapping bootstrap (0002a_inventory_mapping_bootstrap.sql) has not been applied.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'inventory_uom_migration_mappings'
  ) THEN
    -- Per-SKU coverage
    IF EXISTS (
      SELECT 1 FROM "inventory_catalog_items" ici
      WHERE ici."unit_of_measure" IN ('DRUM', 'ROLL')
        AND NOT EXISTS (
          SELECT 1 FROM "inventory_uom_migration_mappings" m
          WHERE m."organisation_id" = ici."organisation_id" AND m."sku" = ici."sku"
        )
    ) THEN
      RAISE EXCEPTION 'PREFLIGHT ABORT: UNMAPPED DRUM/ROLL inventory SKU(s) lack an approved row in inventory_uom_migration_mappings. Implicit fallback is forbidden.';
    END IF;

    -- Orphan mappings (no matching source SKU in the same organisation)
    IF EXISTS (
      SELECT 1 FROM "inventory_uom_migration_mappings" m
      WHERE NOT EXISTS (
        SELECT 1 FROM "inventory_catalog_items" ici
        WHERE ici."organisation_id" = m."organisation_id" AND ici."sku" = m."sku"
      )
    ) THEN
      RAISE EXCEPTION 'PREFLIGHT ABORT: ORPHAN MAPPING row(s) in inventory_uom_migration_mappings reference no source SKU in the same organisation.';
    END IF;

    -- Source-to-mapping consistency: legacy unit of measure
    IF EXISTS (
      SELECT 1 FROM "inventory_uom_migration_mappings" m
      JOIN "inventory_catalog_items" ici
        ON ici."organisation_id" = m."organisation_id" AND ici."sku" = m."sku"
      WHERE m."legacy_unit_of_measure" <> ici."unit_of_measure"
    ) THEN
      RAISE EXCEPTION 'PREFLIGHT ABORT: MAPPING MISMATCH (legacy_unit_of_measure differs from source unit_of_measure).';
    END IF;

    -- Source-to-mapping consistency: legacy tracking mode & incompatible LENGTH_BASED + non-length UOM (W1.8 F-01)
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'inventory_catalog_items' AND column_name = 'tracking_mode'
    ) THEN
      IF EXISTS (
        SELECT 1 FROM "inventory_catalog_items" ici
        WHERE ici."tracking_mode" = 'LENGTH_BASED'
          AND ici."unit_of_measure" NOT IN ('METER', 'KILOMETER')
          AND NOT EXISTS (
            SELECT 1 FROM "inventory_uom_migration_mappings" m
            WHERE m."organisation_id" = ici."organisation_id" AND m."sku" = ici."sku"
          )
      ) THEN
        RAISE EXCEPTION 'PREFLIGHT ABORT: INCOMPATIBLE LEGACY TRACKING/UOM (LENGTH_BASED with non-length unit_of_measure) requires explicit SKU mapping in inventory_uom_migration_mappings.';
      END IF;

      IF EXISTS (
        SELECT 1 FROM "inventory_uom_migration_mappings" m
        JOIN "inventory_catalog_items" ici
          ON ici."organisation_id" = m."organisation_id" AND ici."sku" = m."sku"
        WHERE m."legacy_tracking_mode" IS DISTINCT FROM ici."tracking_mode"
      ) THEN
        RAISE EXCEPTION 'PREFLIGHT ABORT: MAPPING MISMATCH (legacy_tracking_mode differs from source tracking_mode).';
      END IF;
    END IF;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Sequence Hardening & Safe Alignment Before Enabling Allocation Trigger
-- -----------------------------------------------------------------------------
ALTER SEQUENCE "public"."ci_reference_seq"
  INCREMENT BY 1
  MINVALUE 1
  MAXVALUE 99999999999
  NO CYCLE
  CACHE 1;

DO $$
DECLARE
  v_max_ref bigint;
  v_seq_val bigint;
  v_called  boolean;
BEGIN
  SELECT COALESCE(MAX("ci_reference"::bigint), 0) INTO v_max_ref FROM "configuration_items";
  SELECT last_value, is_called INTO v_seq_val, v_called FROM "public"."ci_reference_seq";
  IF v_max_ref > (CASE WHEN v_called THEN v_seq_val ELSE 0 END) THEN
    PERFORM setval('public.ci_reference_seq', v_max_ref, true);
  END IF;
END $$;

ALTER TABLE "configuration_items"
  ALTER COLUMN "ci_reference" DROP DEFAULT;

-- -----------------------------------------------------------------------------
-- 3. Deterministic, Retry-Safe Backfill (Promotes Matching Secondary Only)
-- -----------------------------------------------------------------------------
UPDATE "asset_categories"
SET "asset_domain" = 'IT_EQUIPMENT'
WHERE "code" = 'IT_EQUIPMENT'
  AND "asset_domain" <> 'IT_EQUIPMENT';

UPDATE "configuration_items" ci
SET "asset_domain" = ac."asset_domain"
FROM "asset_categories" ac
WHERE ci."category_id" = ac."id"
  AND ci."asset_domain" <> ac."asset_domain";

ALTER TABLE "ci_business_pillars"
  ADD COLUMN IF NOT EXISTS "organisation_id" uuid;

UPDATE "ci_business_pillars" cbp
SET "organisation_id" = ci."organisation_id"
FROM "configuration_items" ci
WHERE cbp."ci_id" = ci."id"
  AND cbp."organisation_id" IS NULL;

-- Insert or promote matching secondary association ONLY when preflight confirmed no competing primary
INSERT INTO "ci_business_pillars" ("ci_id", "organisation_id", "business_pillar_id", "is_primary")
SELECT ci."id", ci."organisation_id", ci."business_pillar_id", true
FROM "configuration_items" ci
WHERE ci."business_pillar_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "ci_business_pillars" cbp
    WHERE cbp."ci_id" = ci."id" AND cbp."is_primary" = true
  )
ON CONFLICT ("ci_id", "business_pillar_id") DO UPDATE
  SET "is_primary" = true
  WHERE "ci_business_pillars"."is_primary" = false;

ALTER TABLE "ci_business_pillars"
  ALTER COLUMN "organisation_id" SET NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. Preserve Inventory Classification via Explicit SKU Mappings (Zero Implicit DRUM/ROLL Fallback)
-- -----------------------------------------------------------------------------
-- BEGIN inventory_uom_migration_mappings bootstrap
CREATE TABLE IF NOT EXISTS "inventory_uom_migration_mappings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL REFERENCES "public"."organisations"("id") ON DELETE RESTRICT,
  "sku" varchar(80) NOT NULL,
  "legacy_tracking_mode" varchar(24),
  "legacy_unit_of_measure" varchar(32) NOT NULL,
  "target_quantity_basis" varchar(24) NOT NULL,
  "target_unit_of_measure" varchar(32) NOT NULL,
  "approved_by" varchar(150) NOT NULL,
  "approved_at" timestamp with time zone DEFAULT now() NOT NULL,
  "notes" text,
  CONSTRAINT "chk_inv_uom_mapping_compatible" CHECK (
    ("target_quantity_basis" = 'LENGTH' AND "target_unit_of_measure" IN ('METER', 'KILOMETER')) OR
    ("target_quantity_basis" = 'WEIGHT' AND "target_unit_of_measure" = 'KILOGRAM') OR
    ("target_quantity_basis" = 'VOLUME' AND "target_unit_of_measure" = 'LITER') OR
    ("target_quantity_basis" = 'COUNT' AND "target_unit_of_measure" IN ('UNIT', 'BOX', 'PACK', 'ROLL', 'DRUM'))
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_inv_uom_mapping_org_sku"
  ON "inventory_uom_migration_mappings" USING btree ("organisation_id", "sku");
-- END inventory_uom_migration_mappings bootstrap

ALTER TABLE "inventory_catalog_items"
  ADD COLUMN IF NOT EXISTS "quantity_basis" varchar(24) NOT NULL DEFAULT 'COUNT',
  ADD COLUMN IF NOT EXISTS "is_batch_tracked" boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'inventory_catalog_items'
      AND column_name = 'tracking_mode'
  ) THEN
    -- 4a. Apply explicit approved SKU mappings for DRUM / ROLL records first
    UPDATE "inventory_catalog_items" ici
    SET
      "is_consumable" = ici."is_consumable" OR (ici."tracking_mode" = 'CONSUMABLE'),
      "is_batch_tracked" = ici."is_batch_tracked" OR (ici."tracking_mode" = 'BATCH_LOT'),
      "quantity_basis" = m."target_quantity_basis",
      "unit_of_measure" = m."target_unit_of_measure"
    FROM "inventory_uom_migration_mappings" m
    WHERE m."organisation_id" = ici."organisation_id"
      AND m."sku" = ici."sku";

    -- 4b. Apply deterministic mapping for unambiguous non-DRUM/non-ROLL records
    UPDATE "inventory_catalog_items" ici
    SET
      "is_consumable" = ici."is_consumable" OR (ici."tracking_mode" = 'CONSUMABLE'),
      "is_batch_tracked" = ici."is_batch_tracked" OR (ici."tracking_mode" = 'BATCH_LOT'),
      "quantity_basis" = CASE
        WHEN ici."tracking_mode" = 'LENGTH_BASED'
          OR ici."unit_of_measure" IN ('METER', 'KILOMETER') THEN 'LENGTH'
        WHEN ici."unit_of_measure" = 'KILOGRAM' THEN 'WEIGHT'
        WHEN ici."unit_of_measure" = 'LITER' THEN 'VOLUME'
        ELSE 'COUNT'
      END
    WHERE ici."unit_of_measure" NOT IN ('DRUM', 'ROLL')
      AND NOT EXISTS (
        SELECT 1 FROM "inventory_uom_migration_mappings" m
        WHERE m."organisation_id" = ici."organisation_id" AND m."sku" = ici."sku"
      );
  END IF;
END $$;

ALTER TABLE "inventory_catalog_items"
  DROP CONSTRAINT IF EXISTS "chk_inventory_tracking_mode",
  DROP COLUMN IF EXISTS "tracking_mode",
  ADD CONSTRAINT "chk_inventory_quantity_basis"
    CHECK ("quantity_basis" IN ('COUNT', 'LENGTH', 'WEIGHT', 'VOLUME')),
  ADD CONSTRAINT "chk_inventory_unit_of_measure"
    CHECK ("unit_of_measure" IN ('UNIT', 'METER', 'KILOMETER', 'BOX', 'ROLL', 'DRUM', 'KILOGRAM', 'LITER', 'PACK')),
  ADD CONSTRAINT "chk_inventory_basis_uom_compatible"
    CHECK (
      ("quantity_basis" = 'LENGTH' AND "unit_of_measure" IN ('METER', 'KILOMETER')) OR
      ("quantity_basis" = 'WEIGHT' AND "unit_of_measure" = 'KILOGRAM') OR
      ("quantity_basis" = 'VOLUME' AND "unit_of_measure" = 'LITER') OR
      ("quantity_basis" = 'COUNT' AND "unit_of_measure" IN ('UNIT', 'BOX', 'PACK', 'ROLL', 'DRUM'))
    );

-- -----------------------------------------------------------------------------
-- 5. Composite Unique Keys for Tenant & Semantic Taxonomy Integrity
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS "uq_regions_id_org"
  ON "regions" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_operational_zones_id_org"
  ON "operational_zones" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_sites_id_org"
  ON "sites" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_business_pillars_id_org"
  ON "business_pillars" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_categories_id_org"
  ON "asset_categories" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_categories_id_org_domain"
  ON "asset_categories" USING btree ("id", "organisation_id", "asset_domain");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_subcategories_id_org"
  ON "asset_subcategories" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_subcategories_id_cat_org"
  ON "asset_subcategories" USING btree ("id", "category_id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ci_classes_id_org"
  ON "ci_classes" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ci_classes_id_subcat_org"
  ON "ci_classes" USING btree ("id", "subcategory_id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_configuration_items_id_org"
  ON "configuration_items" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_inventory_catalog_id_org"
  ON "inventory_catalog_items" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_warehouses_id_org"
  ON "warehouses" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_stock_locations_id_org"
  ON "stock_locations" USING btree ("id", "organisation_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_stock_batches_id_org"
  ON "stock_batches" USING btree ("id", "organisation_id");

-- -----------------------------------------------------------------------------
-- 6. Tenant-Safe & Hierarchy-Safe Composite Foreign Keys (Aligned with Drizzle)
-- -----------------------------------------------------------------------------
ALTER TABLE "operational_zones"
  DROP CONSTRAINT IF EXISTS "operational_zones_region_id_regions_id_fk",
  ADD CONSTRAINT "fk_op_zone_region_org"
    FOREIGN KEY ("region_id", "organisation_id")
    REFERENCES "public"."regions"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "sites"
  DROP CONSTRAINT IF EXISTS "sites_operational_zone_id_operational_zones_id_fk",
  ADD CONSTRAINT "fk_site_op_zone_org"
    FOREIGN KEY ("operational_zone_id", "organisation_id")
    REFERENCES "public"."operational_zones"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "ci_relationships"
  DROP CONSTRAINT IF EXISTS "ci_relationships_source_ci_id_configuration_items_id_fk",
  DROP CONSTRAINT IF EXISTS "ci_relationships_target_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_ci_rel_source_org"
    FOREIGN KEY ("source_ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_ci_rel_target_org"
    FOREIGN KEY ("target_ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "ci_attributes"
  DROP CONSTRAINT IF EXISTS "ci_attributes_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_ci_attr_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE CASCADE;

ALTER TABLE "asset_lifecycle_events"
  DROP CONSTRAINT IF EXISTS "asset_lifecycle_events_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_asset_lifecycle_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "asset_assignments"
  DROP CONSTRAINT IF EXISTS "asset_assignments_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_asset_assign_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "asset_ownership_records"
  DROP CONSTRAINT IF EXISTS "asset_ownership_records_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_asset_owner_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "asset_history"
  DROP CONSTRAINT IF EXISTS "asset_history_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_asset_hist_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT;
ALTER TABLE "asset_subcategories"
  DROP CONSTRAINT IF EXISTS "asset_subcategories_category_id_asset_categories_id_fk",
  ADD CONSTRAINT "fk_subcat_category_org"
    FOREIGN KEY ("category_id", "organisation_id")
    REFERENCES "public"."asset_categories"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "ci_classes"
  DROP CONSTRAINT IF EXISTS "ci_classes_subcategory_id_asset_subcategories_id_fk",
  DROP CONSTRAINT IF EXISTS "ci_classes_default_business_pillar_id_business_pillars_id_fk",
  ADD CONSTRAINT "fk_ci_class_subcat_org"
    FOREIGN KEY ("subcategory_id", "organisation_id")
    REFERENCES "public"."asset_subcategories"("id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_ci_class_pillar_org"
    FOREIGN KEY ("default_business_pillar_id", "organisation_id")
    REFERENCES "public"."business_pillars"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "configuration_items"
  ALTER COLUMN "business_pillar_id" DROP NOT NULL,
  DROP CONSTRAINT IF EXISTS "configuration_items_category_id_asset_categories_id_fk",
  DROP CONSTRAINT IF EXISTS "configuration_items_subcategory_id_asset_subcategories_id_fk",
  DROP CONSTRAINT IF EXISTS "configuration_items_ci_class_id_ci_classes_id_fk",
  DROP CONSTRAINT IF EXISTS "configuration_items_business_pillar_id_business_pillars_id_fk",
  DROP CONSTRAINT IF EXISTS "configuration_items_site_id_sites_id_fk",
  ADD CONSTRAINT "chk_ci_operational_requires_pillar"
    CHECK ("asset_domain" = 'IT_EQUIPMENT' OR "business_pillar_id" IS NOT NULL),
  ADD CONSTRAINT "fk_ci_category_org_domain"
    FOREIGN KEY ("category_id", "organisation_id", "asset_domain")
    REFERENCES "public"."asset_categories"("id", "organisation_id", "asset_domain")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_ci_subcategory_cat_org"
    FOREIGN KEY ("subcategory_id", "category_id", "organisation_id")
    REFERENCES "public"."asset_subcategories"("id", "category_id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_ci_class_subcat_org"
    FOREIGN KEY ("ci_class_id", "subcategory_id", "organisation_id")
    REFERENCES "public"."ci_classes"("id", "subcategory_id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_ci_primary_pillar_org"
    FOREIGN KEY ("business_pillar_id", "organisation_id")
    REFERENCES "public"."business_pillars"("id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_ci_site_org"
    FOREIGN KEY ("site_id", "organisation_id")
    REFERENCES "public"."sites"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "ci_business_pillars"
  DROP CONSTRAINT IF EXISTS "ci_business_pillars_ci_id_configuration_items_id_fk",
  DROP CONSTRAINT IF EXISTS "ci_business_pillars_business_pillar_id_business_pillars_id_fk",
  ADD CONSTRAINT "fk_ci_bp_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE CASCADE,
  ADD CONSTRAINT "fk_ci_bp_pillar_org"
    FOREIGN KEY ("business_pillar_id", "organisation_id")
    REFERENCES "public"."business_pillars"("id", "organisation_id")
    ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ci_business_pillars_one_primary"
  ON "ci_business_pillars" USING btree ("ci_id")
  WHERE "is_primary" = true;

ALTER TABLE "inventory_catalog_items"
  DROP CONSTRAINT IF EXISTS "inventory_catalog_items_category_id_asset_categories_id_fk",
  ADD CONSTRAINT "fk_inv_cat_asset_category_org"
    FOREIGN KEY ("category_id", "organisation_id")
    REFERENCES "public"."asset_categories"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "warehouses"
  DROP CONSTRAINT IF EXISTS "warehouses_site_id_sites_id_fk",
  ADD CONSTRAINT "fk_warehouse_site_org"
    FOREIGN KEY ("site_id", "organisation_id")
    REFERENCES "public"."sites"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "stock_locations"
  DROP CONSTRAINT IF EXISTS "stock_locations_warehouse_id_warehouses_id_fk",
  ADD CONSTRAINT "fk_stock_loc_wh_org"
    FOREIGN KEY ("warehouse_id", "organisation_id")
    REFERENCES "public"."warehouses"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "stock_batches"
  DROP CONSTRAINT IF EXISTS "stock_batches_catalog_item_id_inventory_catalog_items_id_fk",
  DROP CONSTRAINT IF EXISTS "stock_batches_stock_location_id_stock_locations_id_fk",
  ADD CONSTRAINT "fk_stock_batch_catalog_org"
    FOREIGN KEY ("catalog_item_id", "organisation_id")
    REFERENCES "public"."inventory_catalog_items"("id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_stock_batch_loc_org"
    FOREIGN KEY ("stock_location_id", "organisation_id")
    REFERENCES "public"."stock_locations"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "stock_movements"
  DROP CONSTRAINT IF EXISTS "stock_movements_stock_batch_id_stock_batches_id_fk",
  ADD CONSTRAINT "fk_stock_mv_batch_org"
    FOREIGN KEY ("stock_batch_id", "organisation_id")
    REFERENCES "public"."stock_batches"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "equipment_issues"
  DROP CONSTRAINT IF EXISTS "equipment_issues_ci_id_configuration_items_id_fk",
  ADD CONSTRAINT "fk_eq_issue_ci_org"
    FOREIGN KEY ("ci_id", "organisation_id")
    REFERENCES "public"."configuration_items"("id", "organisation_id")
    ON DELETE RESTRICT;

ALTER TABLE "consumables_usage"
  DROP CONSTRAINT IF EXISTS "consumables_usage_catalog_item_id_inventory_catalog_items_id_fk",
  DROP CONSTRAINT IF EXISTS "consumables_usage_stock_batch_id_stock_batches_id_fk",
  ADD CONSTRAINT "fk_cons_usage_catalog_org"
    FOREIGN KEY ("catalog_item_id", "organisation_id")
    REFERENCES "public"."inventory_catalog_items"("id", "organisation_id")
    ON DELETE RESTRICT,
  ADD CONSTRAINT "fk_cons_usage_batch_org"
    FOREIGN KEY ("stock_batch_id", "organisation_id")
    REFERENCES "public"."stock_batches"("id", "organisation_id")
    ON DELETE RESTRICT;

-- -----------------------------------------------------------------------------
-- 7. Triggers: CI Reference Allocation/Immutability/Soft-Delete & Trigger-Depth Guard
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION "public"."fn_allocate_ci_reference"()
RETURNS trigger AS $$
BEGIN
  IF NEW."ci_reference" IS NOT NULL THEN
    RAISE EXCEPTION 'Manual ci_reference assignment is forbidden; references are database-allocated from ci_reference_seq.';
  END IF;
  NEW."ci_reference" := lpad(nextval('public.ci_reference_seq')::text, 11, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_ci_reference_allocate" ON "configuration_items";
CREATE TRIGGER "trg_ci_reference_allocate"
  BEFORE INSERT ON "configuration_items"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."fn_allocate_ci_reference"();

CREATE OR REPLACE FUNCTION "public"."fn_enforce_ci_reference_immutable"()
RETURNS trigger AS $$
BEGIN
  IF NEW."ci_reference" IS DISTINCT FROM OLD."ci_reference" THEN
    RAISE EXCEPTION 'ci_reference is immutable once issued (cannot change % to %)',
      OLD."ci_reference", NEW."ci_reference";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_ci_reference_immutable" ON "configuration_items";
CREATE TRIGGER "trg_ci_reference_immutable"
  BEFORE UPDATE ON "configuration_items"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."fn_enforce_ci_reference_immutable"();

CREATE OR REPLACE FUNCTION "public"."fn_prevent_ci_hard_delete"()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Hard delete of configuration_items is forbidden; use soft delete (deleted_at) / RETIRED status to preserve reference non-reuse.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_ci_prevent_hard_delete" ON "configuration_items";
CREATE TRIGGER "trg_ci_prevent_hard_delete"
  BEFORE DELETE ON "configuration_items"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."fn_prevent_ci_hard_delete"();

-- Authoritative primary-pillar sync (executes at pg_trigger_depth() = 1 -> nested writes run at depth >= 2)
CREATE OR REPLACE FUNCTION "public"."fn_sync_ci_primary_pillar"()
RETURNS trigger AS $$
BEGIN
  IF NEW."business_pillar_id" IS NOT NULL THEN
    UPDATE "ci_business_pillars"
    SET "is_primary" = false
    WHERE "ci_id" = NEW."id"
      AND "business_pillar_id" <> NEW."business_pillar_id"
      AND "is_primary" = true;

    INSERT INTO "ci_business_pillars" ("ci_id", "organisation_id", "business_pillar_id", "is_primary")
    VALUES (NEW."id", NEW."organisation_id", NEW."business_pillar_id", true)
    ON CONFLICT ("ci_id", "business_pillar_id") DO UPDATE
      SET "is_primary" = true;
  ELSE
    UPDATE "ci_business_pillars"
    SET "is_primary" = false
    WHERE "ci_id" = NEW."id"
      AND "is_primary" = true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_sync_ci_primary_pillar" ON "configuration_items";
CREATE TRIGGER "trg_sync_ci_primary_pillar"
  AFTER INSERT OR UPDATE OF "business_pillar_id" ON "configuration_items"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."fn_sync_ci_primary_pillar"();

-- Trigger-depth guard: direct SQL runs at pg_trigger_depth() = 1 and CANNOT spoof depth > 1
CREATE OR REPLACE FUNCTION "public"."fn_guard_ci_business_pillars_primary"()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'INSERT' AND NEW."is_primary" = true THEN
    RAISE EXCEPTION 'Cannot directly insert is_primary=true into ci_business_pillars; update configuration_items.business_pillar_id instead.';
  ELSIF TG_OP = 'UPDATE' AND (OLD."is_primary" = true OR NEW."is_primary" = true) THEN
    RAISE EXCEPTION 'Cannot directly modify is_primary on ci_business_pillars; update configuration_items.business_pillar_id instead.';
  ELSIF TG_OP = 'DELETE' AND OLD."is_primary" = true THEN
    RAISE EXCEPTION 'Cannot directly delete the primary pillar association from ci_business_pillars; update configuration_items.business_pillar_id first.';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_guard_ci_business_pillars_primary" ON "ci_business_pillars";
CREATE TRIGGER "trg_guard_ci_business_pillars_primary"
  BEFORE INSERT OR UPDATE OR DELETE ON "ci_business_pillars"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."fn_guard_ci_business_pillars_primary"();
