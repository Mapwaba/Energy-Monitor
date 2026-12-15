# Enegry Monitor — W1.8 Data Preservation Assessment

**Baseline Migrations Preserved Untouched:** `0000_tricky_mathemanic.sql`, `0001_reflective_eternals.sql`

- **Incompatible Legacy Tracking/UOM (`LENGTH_BASED` + `BOX`/`PACK`/`UNIT`):** Detected in read-only preflight (`INCOMPATIBLE_LEGACY_TRACKING_UOM`) and aborted in `0002` before any DDL/DML unless explicitly mapped in `inventory_uom_migration_mappings`. Original `legacy_tracking_mode` and `legacy_unit_of_measure` are preserved permanently; no unit of measure is ever silently converted.
- **Ambiguous Packaging Units (`DRUM`/`ROLL`):** Same explicit per-SKU mapping requirement and preflight abort; zero implicit fallback.
- **CI References & Primary Pillars:** Unchanged from W1.7 — `ci_reference_seq` (`NO CYCLE`, aligned above max existing ref), immutable & soft-delete protected; primary-pillar sync guarded by `pg_trigger_depth() > 1`.
