# Enegry Monitor — W1.5 Final Migration Safety Corrections Review

**Organisation:** KingTech Energie SARL  
**Baseline:** Foundation v0.3 + W1.4  
**Reference:** Jervice W1.4 Independent Source Review  
**Status:** Corrective Work Only — Migration Execution NOT Authorised

---

## 1. Resolution of All Six W1.4 Findings

| # | Finding | W1.5 Resolution |
| :--- | :--- | :--- |
| **1** | **Integration database safety** | `assertSafeTestDatabaseUrl` in `pg.integration.test.ts` now uses the WHATWG `URL` parser (no raw substring checks), strictly validating `protocol` (`postgres:`/`postgresql:`), `hostname` (`localhost`/`127.0.0.1`), and `databaseName` (must start with `enegry_monitor_test` or end with `_test`, never `prod`/`staging`/`dev`/`main`). Destructive schema reset requires explicit `ALLOW_DESTRUCTIVE_TEST_RESET=true`. |
| **2** | **Inventory classification preservation** | `0002_w1_1_architecture_hardening.sql` maps `tracking_mode = 'LENGTH_BASED'` and `METER`/`KILOMETER` to `quantity_basis = 'LENGTH'`, and no longer auto-classifies `DRUM`/`ROLL` as `LENGTH`. `0002_preflight_conflict_report.sql` flags all `DRUM`/`ROLL` rows as `AMBIGUOUS_PACKAGING_UOM` for explicit SKU-level mapping. |
| **3** | **Inventory dimensional integrity** | Added `chk_inventory_basis_uom_compatible` in both `inventory.ts` and `0002_w1_1_architecture_hardening.sql`: `LENGTH -> METER|KILOMETER`, `WEIGHT -> KILOGRAM`, `VOLUME -> LITER`, `COUNT -> UNIT|BOX|PACK|ROLL|DRUM` (preventing `WEIGHT + METER`, etc.) while keeping `is_consumable` and `is_batch_tracked` orthogonal. |
| **4** | **CI sequence integration validation** | `pg.integration.test.ts` seeds a pre-0002 CI with `ci_reference = '00000000050'`, applies `0002`, verifies `pg_sequences` (`cycle = false`, `max_value = 99999999999`), and verifies the next allocated CI receives `'00000000051'`. |
| **5** | **Drizzle insert typing** | Added `.default(sql\`NULL\`)` on `configurationItems.ciReference` in `cmdb.ts` so `db.insert(configurationItems).values(...)` omits `ciReference` cleanly with zero casts or placeholder values while `0002` drops the SQL default so `trg_ci_reference_allocate` controls allocation. |
| **6** | **Expanded PostgreSQL 16 integration coverage** | Expanded `pg.integration.test.ts` to cover all 4 legacy `tracking_mode` values, `DRUM` packaging, dimensional check rejection, pre-0002 CI sequence alignment, typed Drizzle insert, corporate IT without operational pillar, cross-org rejection, and taxonomy hierarchy mismatch. Gated behind `RUN_PG_INTEGRATION=true` (never reported as passed unless executed against PostgreSQL 16 + PostGIS 3.4). |

---

## 2. Data-Preservation Assessment

- **Zero Silent Loss:** Legacy `tracking_mode` (`BULK`, `CONSUMABLE`, `BATCH_LOT`, `LENGTH_BASED`) is migrated into `quantity_basis`, `is_consumable`, and `is_batch_tracked` **before** `tracking_mode` is dropped.
- **No Guessing on Packaging Units:** `DRUM` and `ROLL` remain discrete `COUNT` units unless explicitly mapped via preflight (`AMBIGUOUS_PACKAGING_UOM`).
- **Sequence Continuity:** Existing numeric CI references are scanned and `ci_reference_seq` is advanced via `setval` before `trg_ci_reference_allocate` activates.

---

## 3. W1.5 Changelog

- `packages/database/src/schema/cmdb.ts`: Made `ciReference` optional on Drizzle insert via `.default(sql\`NULL\`)` without casts/placeholders.
- `packages/database/src/schema/inventory.ts`: Added `chk_inventory_basis_uom_compatible`.
- `packages/database/drizzle/proposed/0002_preflight_conflict_report.sql`: Added `AMBIGUOUS_PACKAGING_UOM` check for `DRUM`/`ROLL`.
- `packages/database/drizzle/proposed/0002_w1_1_architecture_hardening.sql`: Removed automatic `DRUM`/`ROLL` -> `LENGTH` inference and added `chk_inventory_basis_uom_compatible`.
- `packages/database/src/pg.integration.test.ts`: Replaced substring URL check with `new URL(...)` parser, added `ALLOW_DESTRUCTIVE_TEST_RESET=true` guard, added pre-0002 CI (`00000000050`) sequence alignment test, all legacy tracking modes, and typed Drizzle insert test.
- `packages/database/src/schema.test.ts`: Added unit tests for `assertSafeTestDatabaseUrl`, `chk_inventory_basis_uom_compatible`, and `AMBIGUOUS_PACKAGING_UOM`.
