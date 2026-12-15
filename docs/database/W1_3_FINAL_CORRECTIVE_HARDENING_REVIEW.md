# Enegry Monitor — W1.3 Final Corrective Hardening & PostgreSQL Integration Review

**Organisation:** KingTech Energie SARL  
**Baseline:** Foundation v0.3 + W1.1  
**Reference:** Jervice W1.2 Independent Source Review  
**Status:** Corrections & Test Preparation Only — Migration Execution NOT Authorised

---

## 1. Resolution of W1.2 Review Findings (Items 1–7)

| Area | W1.3 Corrective Hardening Implemented |
| :--- | :--- |
| **1. Primary Pillar Consistency** | `configuration_items.business_pillar_id` is the single authoritative primary-pillar column. `trg_sync_ci_primary_pillar` mirrors changes into `ci_business_pillars(is_primary = true)` using session guard `set_config('enegry.syncing_primary_pillar', 'on', true)` to prevent recursion. `trg_guard_ci_business_pillars_primary` blocks direct `INSERT`/`UPDATE`/`DELETE` of `is_primary = true` rows in `ci_business_pillars`, eliminating drift while preserving secondary multi-pillar associations (`is_primary = false`). |
| **2. Backfill Safety** | Added standalone read-only `0002_preflight_conflict_report.sql` and an aborting `DO $$` preflight block at the top of `0002_w1_1_architecture_hardening.sql` that detects multiple primaries, primary-pillar drift, and cross-organisation mismatches before any write. Backfill uses `NOT EXISTS (... is_primary = true)` + `ON CONFLICT DO NOTHING` so existing primary assignments are never silently overwritten and retries are deterministic. |
| **3. CI Reference Integrity** | Removed column `DEFAULT` on `configuration_items.ci_reference` and added `BEFORE INSERT` trigger `trg_ci_reference_allocate` which rejects manual non-null `ci_reference` values and allocates `lpad(nextval('public.ci_reference_seq')::text, 11, '0')` from the `NO CYCLE` sequence. Added `trg_ci_reference_immutable` (`BEFORE UPDATE`) and `trg_ci_prevent_hard_delete` (`BEFORE DELETE`) to enforce immutability and soft-delete/retirement non-reuse. |
| **4. Drizzle & SQL Alignment** | Removed the redundant single-column `organisation_id` FK on `ci_business_pillars` (covered by `fk_ci_bp_ci_org` and `fk_ci_bp_pillar_org`). Every composite unique index and composite FK name matches 1:1 between Drizzle schemas and `0002_w1_1_architecture_hardening.sql`. |
| **5. Tenant Integrity** | Enforced same-organisation composite FKs across taxonomy and inventory: `fk_subcat_category_org`, `fk_ci_class_subcat_org`, `fk_ci_class_pillar_org`, `fk_ci_category_org_domain`, `fk_ci_subcategory_org`, `fk_ci_class_org`, `fk_ci_primary_pillar_org`, `fk_ci_bp_ci_org`, `fk_ci_bp_pillar_org`, `fk_inv_cat_asset_category_org`, `fk_stock_loc_wh_org`, `fk_stock_batch_catalog_org`, `fk_stock_batch_loc_org`. |
| **6. Orthogonal Inventory Model** | Replaced mutually exclusive `tracking_mode` with composable attributes on `inventory_catalog_items`: `quantity_basis` (`COUNT \| LENGTH \| WEIGHT \| VOLUME`), `is_consumable`, `is_batch_tracked`, and `unit_of_measure` (`UNIT \| METER \| KILOMETER \| BOX \| ROLL \| DRUM \| KILOGRAM \| LITER \| PACK`). Fibre-optic cable drums can now be `LENGTH` + `METER`/`DRUM` + `is_batch_tracked = true` + `is_consumable = true` simultaneously, while serialized equipment stays in `configuration_items`. |
| **7. PostgreSQL 16 Integration Tests** | Added `packages/database/src/pg.integration.test.ts` gated by `RUN_PG_INTEGRATION=true`. Clearly marked **SKIPPED (not executed)** until a live PostgreSQL 16 + PostGIS 3.4 instance is available and migration execution is authorised. |

---

## 2. W1.3 Changelog

| File | Change | Reason |
| :--- | :--- | :--- |
| `packages/database/src/schema/cmdb.ts` | Added `uq_asset_categories_id_org`, `uq_asset_subcategories_id_org`, `uq_ci_classes_id_org`; added composite tenant FKs across taxonomy & CI; removed `DEFAULT` on `ci_reference` (trigger-allocated); removed redundant org FK on `ci_business_pillars` | Resolve W1.2 findings 3, 4, and 5 |
| `packages/database/src/schema/inventory.ts` | Replaced `tracking_mode` with orthogonal `quantity_basis`, `is_batch_tracked`, `is_consumable`, `unit_of_measure`; added tenant-safe composite FKs across catalog, warehouses, stock locations, and stock batches | Resolve W1.2 findings 5 and 6 |
| `packages/database/drizzle/proposed/0002_preflight_conflict_report.sql` | Added read-only preflight conflict report query | Resolve W1.2 finding 2 |
| `packages/database/drizzle/proposed/0002_w1_1_architecture_hardening.sql` | Added aborting preflight block, retry-safe `DO NOTHING` backfill, `trg_ci_reference_allocate`, `trg_ci_prevent_hard_delete`, `trg_guard_ci_business_pillars_primary`, session recursion guard, full taxonomy/inventory composite FKs, and orthogonal inventory columns | Resolve W1.2 findings 1–6 while keeping `0000` & `0001` untouched |
| `packages/database/src/pg.integration.test.ts` | Created executable PostgreSQL 16 + PostGIS 3.4 integration test suite (`RUN_PG_INTEGRATION=true`) | Resolve W1.2 finding 7 |
| `packages/database/src/schema.test.ts` | Expanded static/Drizzle/SQL verification tests for all W1.3 constraints and triggers | Verify Drizzle-to-SQL alignment |
