# Enegry Monitor — W1.1 Architecture Hardening & Source Validation Package

**Organisation:** KingTech Energie SARL  
**Baseline:** Enegry Monitor Foundation v0.3  
**Phase:** Pre-Migration (Review & Hardening Only — Migration Execution NOT Authorised)  
**Baseline Migrations Preserved Untouched:**
- `packages/database/drizzle/0000_tricky_mathemanic.sql`
- `packages/database/drizzle/0001_reflective_eternals.sql`

**Proposed Hardening Migration (Not Applied):**
- `packages/database/drizzle/proposed/0002_w1_1_architecture_hardening.sql`

---

## 1. Resolution of Architecture Findings (A–F)

| Finding | Resolution Implemented (Database & Application Level) |
| :--- | :--- |
| **A. Primary Business Pillar** | `configuration_items.business_pillar_id` is now nullable **only** for corporate IT (`CHECK (asset_domain = 'IT_EQUIPMENT' OR business_pillar_id IS NOT NULL)`). `ci_business_pillars` enforces at most one primary pillar per CI via partial unique index `uq_ci_business_pillars_one_primary (ci_id) WHERE is_primary = true`. Trigger `trg_sync_ci_primary_pillar` synchronizes `configuration_items.business_pillar_id` -> `ci_business_pillars(is_primary)` so both representations cannot drift. |
| **B. Organisation Integrity** | Added composite unique keys `uq_business_pillars_id_org (id, organisation_id)`, `uq_configuration_items_id_org (id, organisation_id)`, and `uq_asset_categories_id_org_domain (id, organisation_id, asset_domain)`. Enforced same-organisation composite FKs `fk_ci_primary_pillar_org`, `fk_ci_bp_ci_org`, and `fk_ci_bp_pillar_org` so cross-tenant CI/pillar associations are impossible at the PostgreSQL engine level. |
| **C. Asset Domain Consistency** | Enforced composite FK `fk_ci_category_org_domain (category_id, organisation_id, asset_domain) REFERENCES asset_categories(id, organisation_id, asset_domain) ON DELETE RESTRICT`, plus `CATEGORY_DOMAIN_MISMATCH` validation in `import-validator.ts`. |
| **D. CI Reference Hardening** | Explicitly configured `ci_reference_seq` with `NO CYCLE`, `MINVALUE 1`, `MAXVALUE 99999999999`, `CACHE 1`. Added `BEFORE UPDATE` trigger `trg_ci_reference_immutable` preventing modification of any issued `ci_reference`. Preserves non-reuse via soft-delete (`deleted_at`) without gapless-numbering constraints. |
| **E. Inventory Classification** | Expanded `inventory_catalog_items.tracking_mode` to `IN ('BULK', 'CONSUMABLE', 'BATCH_LOT', 'LENGTH_BASED')` and `unit_of_measure` to `IN ('UNIT', 'METER', 'KILOMETER', 'BOX', 'ROLL', 'DRUM', 'KILOGRAM', 'LITER', 'PACK')` to support fibre-optic cable drums and lot-tracked materials while keeping individually lifecycle-managed equipment strictly in `configuration_items`. |
| **F. Existing Records & Backfill** | Proposed migration `0002_w1_1_architecture_hardening.sql` executes controlled, idempotent backfill **before** adding composite constraints: (1) classifies `IT_EQUIPMENT` category & its CIs explicitly so they are never silently misclassified as `OPERATIONAL_ASSET`; (2) backfills `ci_business_pillars.organisation_id` and primary pillar rows with `ON CONFLICT DO UPDATE`. |

---

## 2. Migration & Backfill Safety Assessment

1. **Zero Data Loss:** No `DROP TABLE`, `DROP COLUMN`, or `DELETE` statements exist in `0002_w1_1_architecture_hardening.sql`.
2. **Idempotent Backfill Ordering:** Category/CI `asset_domain` alignment and `ci_business_pillars.organisation_id` backfill run *before* `SET NOT NULL` and composite `FOREIGN KEY` creation, preventing constraint violations on existing data.
3. **No Silent Misclassification:** `UPDATE asset_categories SET asset_domain = 'IT_EQUIPMENT' WHERE code = 'IT_EQUIPMENT'` followed by syncing `configuration_items.asset_domain` from `asset_categories` guarantees existing IT assets are accurately classified.
4. **Rollback Safety:** All new constraints, indexes, and triggers are explicitly named and can be dropped cleanly if a rollback is ever required in dev/staging.

---

## 3. W1.1 Changelog

| File | Modification | Reason |
| :--- | :--- | :--- |
| `packages/database/src/schema/organisation.ts` | Added `uq_business_pillars_id_org (id, organisation_id)` | Enable composite tenant-safe FKs from CMDB tables |
| `packages/database/src/schema/cmdb.ts` | Made `business_pillar_id` nullable with `chk_ci_operational_requires_pillar`; added `uq_asset_categories_id_org_domain`, `uq_configuration_items_id_org`, `fk_ci_category_org_domain`, `fk_ci_primary_pillar_org`, `ci_business_pillars.organisation_id`, `fk_ci_bp_ci_org`, `fk_ci_bp_pillar_org`, `uq_ci_business_pillars_one_primary` | Resolve findings A, B, and C at the database schema level |
| `packages/database/src/schema/inventory.ts` | Expanded `tracking_mode` (`BULK`, `CONSUMABLE`, `BATCH_LOT`, `LENGTH_BASED`) and added `chk_inventory_unit_of_measure` | Resolve finding E (length-based fibre cable & batch/lot support) |
| `packages/database/drizzle/proposed/0002_w1_1_architecture_hardening.sql` | Added proposed SQL migration with explicit `NO CYCLE`, controlled backfill, composite FKs, partial unique index, and `trg_ci_reference_immutable` + `trg_sync_ci_primary_pillar` triggers | Resolve findings A–F while preserving `0000` and `0001` untouched |
| `packages/database/src/import-validator.ts` | Allowed optional `business_pillar_code` for `IT_EQUIPMENT`; added `CATEGORY_DOMAIN_MISMATCH` check | Align Excel import validation with W1.1 rules |
| `packages/database/src/schema.test.ts` | Added W1.1 test suite covering all 9 required scenarios | Verify all W1.1 integrity rules automatically |
| `docs/database/diagrams/erd.mmd` | Updated cardinality and tenant-scoped labels for `ci_business_pillars` and optional IT primary pillar | Keep ERD synchronized with hardened schema |
