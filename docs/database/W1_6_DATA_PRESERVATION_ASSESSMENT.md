# Enegry Monitor — W1.6 Data Preservation Assessment

**Baseline Migrations Preserved Untouched:**
- `packages/database/drizzle/0000_tricky_mathemanic.sql`
- `packages/database/drizzle/0001_reflective_eternals.sql`

## 1. Inventory Classification & Quantity Preservation (F-01)
- **No Silent Fallback:** Any legacy `inventory_catalog_items` row with `unit_of_measure IN ('DRUM', 'ROLL')` causes Migration 0002 to **abort in preflight before any DDL or DML** unless an explicit, approved row exists in `inventory_uom_migration_mappings`.
- **Traceability:** `inventory_uom_migration_mappings` permanently retains `legacy_tracking_mode`, `legacy_unit_of_measure`, `target_quantity_basis`, `target_unit_of_measure`, `approved_by`, `approved_at`, and `notes`.
- **Non-Ambiguous Rows:** `tracking_mode = 'CONSUMABLE'` preserves `is_consumable = true`; `BATCH_LOT` sets `is_batch_tracked = true`; `LENGTH_BASED` / `METER` / `KILOMETER` sets `quantity_basis = 'LENGTH'`; `KILOGRAM` -> `'WEIGHT'`; `LITER` -> `'VOLUME'`. Existing `stock_batches.quantity_on_hand` values are untouched.

## 2. CI Reference & Sequence Preservation
- `ci_reference_seq` is explicitly configured with `NO CYCLE`, `MINVALUE 1`, `MAXVALUE 99999999999`, `CACHE 1`.
- Before `trg_ci_reference_allocate` is enabled, `ci_reference_seq` is safely advanced to `GREATEST(MAX(ci_reference::bigint), seq_last_value)` so no collision can occur with pre-existing CIs.
- Existing `ci_reference` values are locked immutable (`trg_ci_reference_immutable`) and protected against hard deletion (`trg_ci_prevent_hard_delete`), ensuring permanent non-reuse.

## 3. Primary Business Pillar Backfill Safety
- Preflight aborts if any CI has >1 primary pillar or a primary pillar in `ci_business_pillars` that conflicts with `configuration_items.business_pillar_id`.
- Matching secondary rows are promoted (`WHERE is_primary = false`) only after preflight confirms no competing primary exists.
- Corporate IT assets (`asset_domain = 'IT_EQUIPMENT'`) may remain without an operational `business_pillar_id`.

## 4. Tenant Integrity Backfill Safety (F-02)
- Preflight detects any cross-organisation references in `operational_zones`, `sites`, `ci_relationships`, `ci_business_pillars`, and taxonomy before composite FKs are added. No existing valid records are modified or deleted.
