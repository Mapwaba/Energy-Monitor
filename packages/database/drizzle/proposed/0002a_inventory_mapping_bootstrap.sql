-- =============================================================================
-- ENEGRY MONITOR — PROPOSED 0002a INVENTORY MAPPING BOOTSTRAP (W1.7)
-- Status: PROPOSED — DO NOT APPLY UNTIL FORMAL APPROVAL
--
-- Purpose: Create ONLY the empty, additive inventory_uom_migration_mappings table so
-- approved SKU-level mappings for ambiguous DRUM / ROLL records can be recorded
-- BEFORE the read-only preflight report and Migration 0002 are run.
--
-- Required execution order (once authorised):
--   1. 0002a_inventory_mapping_bootstrap.sql   (additive, idempotent, no data changes)
--   2. Insert approved mapping rows (one per ambiguous organisation + SKU)
--   3. 0002_preflight_conflict_report.sql      (read-only; must return zero rows)
--   4. 0002_w1_1_architecture_hardening.sql    (aborts on any unresolved conflict)
--
-- The block between the markers below MUST remain identical to the block in
-- 0002_w1_1_architecture_hardening.sql (verified by schema.test.ts).
-- =============================================================================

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
