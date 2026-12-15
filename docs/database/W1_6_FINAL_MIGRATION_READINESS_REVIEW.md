# Enegry Monitor — W1.6 Final Migration Readiness Review

**Organisation:** KingTech Energie SARL  
**Baseline:** Foundation v0.3 + W1.5  
**Reference:** Jervice W1.5 Independent Source Review  
**Status:** Source-Code Correction & Verification Only — Migration 0002 NOT Applied / NOT Approved

---

## 1. Resolution of Findings F-01 through F-05

| Finding | Resolution Implemented |
| :--- | :--- |
| **F-01 — Inventory Unit Classification** | Removed implicit `DRUM`/`ROLL` fallback. Added explicit persisted SKU mapping table `inventory_uom_migration_mappings` (preserving `legacy_tracking_mode` and `legacy_unit_of_measure`). Preflight (`0002_preflight_conflict_report.sql`) flags `UNRESOLVED_AMBIGUOUS_INVENTORY_UOM`, and `0002_w1_1_architecture_hardening.sql` aborts before any schema/data mutation if any `DRUM`/`ROLL` SKU lacks an approved mapping row. |
| **F-02 — Complete Tenant Integrity** | Added composite tenant FKs across `operational_zones -> regions`, `sites -> operational_zones`, `ci_relationships -> configuration_items (source & target)`, `ci_attributes -> configuration_items`, `asset_lifecycle_events -> configuration_items`, `asset_assignments -> configuration_items`, `asset_ownership_records -> configuration_items`, and `asset_history -> configuration_items`, in addition to all W1.4 taxonomy & inventory composite FKs. **Intentional Global Exception:** `permissions` is global RBAC reference data shared across all organisations (not tenant-owned). |
| **F-03 — PostgreSQL Integration Coverage** | Expanded `pg.integration.test.ts` with executable PostgreSQL 16 + PostGIS 3.4 tests for all 12 required behaviours (including pre-0002 ambiguous `DRUM` abort, mapped `DRUM` success, sequence alignment above `00000000050`, auto-allocation, manual override rejection, `UPDATE` immutability, hard-delete rejection, soft-delete non-reuse, direct primary-pillar write rejection, cross-org `ci_relationships` rejection, taxonomy mismatch rejection, and dimensional compatibility rejection), plus live PG 16+ & PostGIS version verification. |
| **F-04 — Destructive Test DB Safety** | Hardened `assertSafeTestDatabaseUrl` with exact allowlist `APPROVED_TEST_DB_NAMES` (`enegry_monitor_test`, `enegry_monitor_ci_test`, `enegry_monitor_ephemeral_test`), strict `localhost`/`127.0.0.1` host check, query-parameter allowlist (`sslmode=disable` only), mandatory `ALLOW_DESTRUCTIVE_TEST_RESET=true`, and live `verifyConnectedDatabaseIdentity` check before `DROP SCHEMA`. All 6 safety cases verified by automated unit tests. |
| **F-05 — Reproducible Verification** | Included `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `packages/database/package.json`, exact tool versions, environment variables, commands, and honest PASS/FAIL/SKIPPED/NOT CONFIGURED reporting. |

---

## 2. Reproducible Verification Environment & Commands

- **Node.js:** `v22.23.4`
- **pnpm:** `12.15.0`
- **Required PostgreSQL / PostGIS (for live integration):** PostgreSQL `16+` with PostGIS `3.4+` (ephemeral container via `postgis/postgis:16-3.4`)
- **Static & Unit Verification Commands:**
  ```powershell
  pnpm install
  pnpm typecheck
  pnpm db:test
  ```
- **Live PostgreSQL 16 Integration Command (when ephemeral container is available and authorised):**
  ```powershell
  $env:RUN_PG_INTEGRATION='true'
  $env:ALLOW_DESTRUCTIVE_TEST_RESET='true'
  $env:TEST_DATABASE_URL='postgresql://enegry_dev:enegry_dev_local_password@localhost:5432/enegry_monitor_test'
  pnpm db:test
  ```

---

## 3. Test Execution Status Matrix

| Suite | Status | Details |
| :--- | :--- | :--- |
| TypeScript Typecheck (`pnpm typecheck`) | **PASS** | 0 errors |
| Static, Schema, Import & Safety Harness Unit Tests (`src/schema.test.ts`) | **PASS** | 15 passed, 0 failed |
| Live PostgreSQL 16 + PostGIS 3.4 Integration Tests (`src/pg.integration.test.ts`) | **SKIPPED / NOT CONFIGURED** | Docker / PostgreSQL 16 not available on this host; migration execution not authorised |

---

## 4. W1.6 Changelog

- `packages/database/src/schema/organisation.ts`: Added `uq_regions_id_org`, `uq_operational_zones_id_org`, `fk_op_zone_region_org`, `fk_site_op_zone_org`.
- `packages/database/src/schema/cmdb.ts`: Added composite tenant FKs on `ci_relationships` (both source & target), `ci_attributes`, `asset_lifecycle_events`, `asset_assignments`, `asset_ownership_records`, and `asset_history`.
- `packages/database/src/schema/inventory.ts`: Added `inventory_uom_migration_mappings` table with compatibility check.
- `packages/database/drizzle/proposed/0002_preflight_conflict_report.sql`: Added `UNRESOLVED_AMBIGUOUS_INVENTORY_UOM`, `CROSS_ORG_GEO_OR_CI_REL`, and `CROSS_ORG_CI_RELATIONSHIP`.
- `packages/database/drizzle/proposed/0002_w1_1_architecture_hardening.sql`: Added preflight abort for unresolved `DRUM`/`ROLL` SKUs, explicit mapping application, and all F-02 composite FKs.
- `packages/database/src/pg.integration.test.ts`: Added exact DB allowlist, query-param validation, `verifyConnectedDatabaseIdentity`, and full 12-behaviour live PG test suite.
- `packages/database/src/schema.test.ts`: Added all 6 F-04 safety tests and F-01/F-02 schema/SQL verification tests.
