# Enegry Monitor — W1.4 Independent Review Corrections & Migration Readiness

**Organisation:** KingTech Energie SARL  
**Baseline:** Foundation v0.3 + W1.3  
**Reference:** Jervice W1.3 Independent Source Review  
**Status:** Corrective Work Only — Migration Execution NOT Authorised

---

## 1. Resolution of All Seven W1.3 Findings

| # | Finding | W1.4 Resolution |
| :--- | :--- | :--- |
| **1** | **Preserve inventory classification** | `0002_w1_1_architecture_hardening.sql` adds `quantity_basis` and `is_batch_tracked` and migrates existing `tracking_mode` (`BULK`, `CONSUMABLE`, `BATCH_LOT`, `LENGTH_BASED`) + `unit_of_measure` values **before** dropping `tracking_mode`, preserving `is_consumable = is_consumable OR (tracking_mode = 'CONSUMABLE')`. `0002_preflight_conflict_report.sql` reports any ambiguous `unit_of_measure`. |
| **2** | **Correct primary-pillar backfill** | Replaced `ON CONFLICT DO NOTHING` with `ON CONFLICT ("ci_id", "business_pillar_id") DO UPDATE SET "is_primary" = true WHERE "ci_business_pillars"."is_primary" = false`, safely promoting an existing matching secondary association only after preflight confirms no competing primary. |
| **3** | **Strengthen primary-pillar guard** | Removed the user-settable session variable (`enegry.syncing_primary_pillar`) entirely. `fn_guard_ci_business_pillars_primary` now relies on PostgreSQL's `pg_trigger_depth() > 1`, which normal application SQL (depth 1) cannot spoof. |
| **4** | **Complete tenant & semantic taxonomy integrity** | Added composite tenant FKs across `sites`, `configuration_items -> sites`, `warehouses -> sites`, `stock_movements -> stock_batches`, `consumables_usage -> inventory_catalog_items & stock_batches`, and `equipment_issues -> configuration_items`. Added semantic hierarchy composite FKs `fk_ci_subcategory_cat_org (subcategory_id, category_id, organisation_id)` and `fk_ci_class_subcat_org (ci_class_id, subcategory_id, organisation_id)`. |
| **5** | **CI reference sequence alignment & Drizzle ergonomics** | Added read-only sequence check in `0002_preflight_conflict_report.sql` and safe `setval('public.ci_reference_seq', v_max_ref, true)` alignment before enabling `trg_ci_reference_allocate`. Exported `NewConfigurationItem` omitting `ciReference` in `cmdb.ts`. |
| **6** | **Rebuild PostgreSQL 16 integration harness** | Rebuilt `packages/database/src/pg.integration.test.ts` with `assertSafeTestDatabaseUrl` (requires explicit `TEST_DATABASE_URL`, rejects `prod`/`staging`/non-local hosts), one-time migration setup, and live SQL assertions for all 12 scenarios. Gated behind `RUN_PG_INTEGRATION=true` (never reported as passed unless executed against PostgreSQL 16 + PostGIS 3.4). |
| **7** | **Deliverables & baseline preservation** | Preserved `0000_tricky_mathemanic.sql` and `0001_reflective_eternals.sql` untouched; kept `0002_w1_1_architecture_hardening.sql` unapplied in `proposed/`. |

---

## 2. Migration Data-Preservation Assessment

- **Inventory Classification:** Existing `is_consumable = true` rows remain `true`; `tracking_mode = 'CONSUMABLE'` sets `is_consumable = true`; `BATCH_LOT` sets `is_batch_tracked = true`; `LENGTH_BASED` or length units (`METER`, `KILOMETER`, `DRUM`, `ROLL`) set `quantity_basis = 'LENGTH'`; `KILOGRAM` -> `'WEIGHT'`; `LITER` -> `'VOLUME'`. Zero silent loss before `tracking_mode` is dropped.
- **Primary Pillar Backfill:** Preflight aborts if >1 primary or conflicting primary exists; matching secondary rows are promoted cleanly; missing primary rows are inserted.
- **CI References:** Sequence is aligned to `GREATEST(MAX(ci_reference::bigint), seq_last_value)` prior to trigger activation, eliminating any collision with existing rows.

---

## 3. W1.4 Changelog

- `packages/database/src/schema/organisation.ts`: Added `uq_sites_id_org (id, organisation_id)`.
- `packages/database/src/schema/cmdb.ts`: Added `uq_asset_subcategories_id_cat_org`, `uq_ci_classes_id_subcat_org`, `fk_ci_subcategory_cat_org`, `fk_ci_class_subcat_org`, `fk_ci_site_org`, and exported `NewConfigurationItem`.
- `packages/database/src/schema/inventory.ts`: Added `uq_stock_batches_id_org`, `fk_warehouse_site_org`, `fk_stock_mv_batch_org`, `fk_eq_issue_ci_org`, `fk_cons_usage_catalog_org`, `fk_cons_usage_batch_org`.
- `packages/database/drizzle/proposed/0002_preflight_conflict_report.sql`: Added taxonomy hierarchy, ambiguous UoM, and CI sequence alignment checks.
- `packages/database/drizzle/proposed/0002_w1_1_architecture_hardening.sql`: Preserved `tracking_mode` before drop, fixed secondary-promotion backfill, switched primary-pillar guard to `pg_trigger_depth() > 1`, added sequence alignment, and added all W1.4 composite FKs.
- `packages/database/src/pg.integration.test.ts`: Rebuilt full isolated PostgreSQL 16 + PostGIS 3.4 integration harness with unsafe-URL guard.
- `packages/database/src/schema.test.ts`: Expanded static tests for all W1.4 rules.
