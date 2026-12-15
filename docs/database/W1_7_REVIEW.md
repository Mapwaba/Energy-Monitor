# Enegry Monitor — W1.7 Inventory Mapping Bootstrap & Final Test-Safety Closure

**Organisation:** KingTech Energie SARL  
**Baseline:** Foundation v0.3 + W1.6  
**Status:** Narrowly Scoped Correction Complete — Migration Execution NOT Authorised

---

## 1. Resolution of W1.7 Scope Items (1–7)

| # | Scope Item | W1.7 Resolution |
| :--- | :--- | :--- |
| **1** | **Mapping-table bootstrap sequence** | Added standalone additive `packages/database/drizzle/proposed/0002a_inventory_mapping_bootstrap.sql` (exact match to the embedded block in `0002_w1_1_architecture_hardening.sql`, verified by `schema.test.ts`). Execution order: `0002a` -> insert approved SKU mappings -> `0002_preflight_conflict_report.sql` (0 rows) -> `0002_w1_1_architecture_hardening.sql`. |
| **2** | **Per-SKU preflight detection** | Rewrote `0002_preflight_conflict_report.sql` to check `UNRESOLVED_AMBIGUOUS_INVENTORY_UOM` per `(organisation_id, sku)` against `inventory_uom_migration_mappings` (removing the table-existence short-circuit). |
| **3** | **Source-to-mapping consistency** | Both `0002_preflight_conflict_report.sql` and `0002_w1_1_architecture_hardening.sql` now validate `ORPHAN_INVENTORY_MAPPING`, `MAPPING_MISMATCH_UOM` (`legacy_unit_of_measure <> unit_of_measure`), and `MAPPING_MISMATCH_TRACKING_MODE` (`legacy_tracking_mode IS DISTINCT FROM tracking_mode`). |
| **4** | **PostgreSQL & PostGIS minimum versions** | Enforced PostgreSQL `16+` (`server_version_num >= 160000`) and PostGIS `3.4+` (`ARRAY[3, 4]`) in `0002_w1_1_architecture_hardening.sql`, `0002_preflight_conflict_report.sql`, and `pg.integration.test.ts` (`verifyConnectedDatabaseIdentity`). |
| **5** | **Verify connected DB identity before any modification** | `verifyConnectedDatabaseIdentity` is strictly read-only (`SELECT` only — no `CREATE EXTENSION` before verification), and `resetDisposableDatabase` runs it **before** `DROP SCHEMA` or `CREATE EXTENSION`. Verified by recording-mock unit tests proving zero writes occur on identity mismatch, unverifiable identity, or version failure. |
| **6** | **Automated tests for all cases** | Added 13 new W1.7 unit tests in `schema.test.ts` (28 total passing) and expanded `pg.integration.test.ts` to 10 ordered live PostgreSQL tests covering bootstrap, per-SKU preflight, orphan/UoM/tracking-mode mismatches, versions, and all CMDB/tenant rules. |
| **7** | **Preserve baseline migrations** | `0000_tricky_mathemanic.sql` and `0001_reflective_eternals.sql` remain untouched; no migrations were executed and no database was modified. |

---

## 2. Verification Status

| Suite | Status | Result |
| :--- | :--- | :--- |
| TypeScript Typecheck (`pnpm typecheck`) | **PASS** | 0 errors |
| Static, Schema, Import & Safety Harness Unit Tests (`src/schema.test.ts`) | **PASS** | **28 passed**, 0 failed |
| Live PostgreSQL 16 + PostGIS 3.4 Integration Tests (`src/pg.integration.test.ts`) | **SKIPPED / NOT CONFIGURED** | 10 tests skipped (no local Docker/PostgreSQL 16 instance; migration execution not authorised) |
