# Enegry Monitor — W1.8 Final Inventory Compatibility & Database Safety Closure

**Organisation:** KingTech Energie SARL  
**Baseline:** Foundation v0.3 + W1.7  
**Status:** Controlled Source Correction Complete — Migration 0002 & 0002a NOT Executed

---

## 1. Resolution of W1.8 Findings (F-01 & F-02)

| Finding | W1.8 Resolution |
| :--- | :--- |
| **F-01 — Legacy Inventory Compatibility** | Extended `0002_preflight_conflict_report.sql` with `INCOMPATIBLE_LEGACY_TRACKING_UOM` and extended `0002_w1_1_architecture_hardening.sql` preflight (before any DDL/DML) to abort on any `tracking_mode = 'LENGTH_BASED'` paired with a non-length `unit_of_measure` (e.g., `BOX`, `PACK`, `UNIT`, `DRUM`, `ROLL`) lacking an approved row in `inventory_uom_migration_mappings`. Never silently converts a unit of measure. Added both static and live PostgreSQL integration tests. |
| **F-02 — Disposable Database Identity** | Added database-level disposable marker `DISPOSABLE_DB_MARKER = 'ENEGRY_MONITOR_DISPOSABLE_TEST_DB=true'` stored on the PostgreSQL database comment (`COMMENT ON DATABASE enegry_monitor_test IS 'ENEGRY_MONITOR_DISPOSABLE_TEST_DB=true';`) and verified read-only via `shobj_description(oid, 'pg_database')` inside `verifyConnectedDatabaseIdentity` before any write. Survives `DROP SCHEMA public CASCADE`; prevents tunneled shared dev/staging/prod databases from passing even if they share an allowlisted name. |

---

## 2. Verification Status

| Suite | Status | Result |
| :--- | :--- | :--- |
| TypeScript Typecheck (`pnpm typecheck`) | **PASS** | 0 errors |
| Static, Schema, Import & Safety Unit Tests (`src/schema.test.ts`) | **PASS** | **30 passed**, 0 failed |
| Live PostgreSQL 16 + PostGIS 3.4 Integration Tests (`src/pg.integration.test.ts`) | **SKIPPED / NOT CONFIGURED** | 11 tests skipped (not executed; no local Docker/PostgreSQL 16 instance; migration execution not authorised) |
