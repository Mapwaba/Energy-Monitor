# Enegry Monitor — W1 Pre-Migration Architecture Review Package

**Status:** Pending Explicit Approval (No migrations finalized or applied)  
**Baseline:** Enegry Monitor Foundation v0.3  
**Verification State:** Preserved (`pnpm typecheck` 0 errors · `pnpm db:test` 6/6 passed)

---

## 1. Review Package Artifacts

| # | Artifact | File Path |
| :--- | :--- | :--- |
| 1 | Updated ERD (57 tables, 8 domains) | `docs/database/diagrams/erd.mmd` |
| 2 | CMDB Schema (Drizzle ORM) | `packages/database/src/schema/cmdb.ts` |
| 3 | Inventory Schema (Drizzle ORM) | `packages/database/src/schema/inventory.ts` |
| 4 | Incremental SQL Migration (v0.3) | `packages/database/drizzle/0001_reflective_eternals.sql` |
| 5 | Excel Import Validator | `packages/database/src/import-validator.ts` |
| 6 | Automated Schema & Import Tests | `packages/database/src/schema.test.ts` |

---

## 2. Incremental SQL Migration (`0001_reflective_eternals.sql`)

```sql
ALTER SEQUENCE "public"."ci_reference_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999999 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "ci_business_pillars" (
	"ci_id" uuid NOT NULL,
	"business_pillar_id" uuid NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ci_business_pillars_ci_id_business_pillar_id_pk" PRIMARY KEY("ci_id","business_pillar_id")
);
--> statement-breakpoint
ALTER TABLE "asset_categories" ADD COLUMN "asset_domain" varchar(32) DEFAULT 'OPERATIONAL_ASSET' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "asset_domain" varchar(32) DEFAULT 'OPERATIONAL_ASSET' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "external_id" varchar(128);--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "supplier_code" varchar(128);--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "legacy_reference" varchar(128);--> statement-breakpoint
ALTER TABLE "inventory_catalog_items" ADD COLUMN "tracking_mode" varchar(24) DEFAULT 'BULK' NOT NULL;--> statement-breakpoint
ALTER TABLE "ci_business_pillars" ADD CONSTRAINT "ci_business_pillars_ci_id_configuration_items_id_fk" FOREIGN KEY ("ci_id") REFERENCES "public"."configuration_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ci_business_pillars" ADD CONSTRAINT "ci_business_pillars_business_pillar_id_business_pillars_id_fk" FOREIGN KEY ("business_pillar_id") REFERENCES "public"."business_pillars"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_configuration_items_org_external_id" ON "configuration_items" USING btree ("organisation_id","external_id") WHERE "configuration_items"."external_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_configuration_items_org_legacy_ref" ON "configuration_items" USING btree ("organisation_id","legacy_reference") WHERE "configuration_items"."legacy_reference" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_ci_org_domain" ON "configuration_items" USING btree ("organisation_id","asset_domain");--> statement-breakpoint
ALTER TABLE "asset_categories" ADD CONSTRAINT "chk_asset_categories_domain" CHECK ("asset_categories"."asset_domain" IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET'));--> statement-breakpoint
ALTER TABLE "configuration_items" ADD CONSTRAINT "chk_ci_asset_domain" CHECK ("configuration_items"."asset_domain" IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET'));--> statement-breakpoint
ALTER TABLE "inventory_catalog_items" ADD CONSTRAINT "chk_inventory_tracking_mode" CHECK ("inventory_catalog_items"."tracking_mode" IN ('BULK', 'CONSUMABLE'));
```

---

## 3. Technical Architecture Explanations

### 3.1 Primary Business Pillar Consistency (`configuration_items` vs. `ci_business_pillars`)
- **Current Design:** `configuration_items.business_pillar_id` stores the mandatory primary business pillar (`NOT NULL`) for fast single-table filtering and reporting (`idx_ci_org_pillar_status`), while `ci_business_pillars(ci_id, business_pillar_id, is_primary)` supports multi-pillar associations (e.g., shared IT equipment or test instruments used across Fibre Optics and BTS).
- **Consistency Consideration & Recommended Hardening (Pre-Finalization):**
  - Currently, nothing at the SQL level prevents two rows in `ci_business_pillars` from both having `is_primary = true` for the same `ci_id`, or prevents `ci_business_pillars` from drifting from `configuration_items.business_pillar_id`.
  - **Recommended hardening before finalizing:** Add a partial unique index `CREATE UNIQUE INDEX uq_ci_primary_pillar ON ci_business_pillars(ci_id) WHERE is_primary = true;` and synchronize writes in the NestJS service transaction (or via a lightweight PostgreSQL trigger) so `configuration_items.business_pillar_id` always matches the `is_primary = true` row in `ci_business_pillars`.

### 3.2 `asset_domain` Consistency Between `asset_categories` and `configuration_items`
- **Current Design:** Both `asset_categories.asset_domain` and `configuration_items.asset_domain` enforce `CHECK (asset_domain IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET'))`, allowing direct domain filtering on `configuration_items` (`idx_ci_org_domain`) without joining `asset_categories`.
- **Consistency Consideration & Recommended Hardening:**
  - Because `asset_domain` is denormalized onto `configuration_items`, a CI could theoretically be inserted with a domain that differs from its parent `asset_categories.asset_domain` unless constrained.
  - **Recommended hardening before finalizing:** Either enforce consistency via a composite unique key on `asset_categories(id, asset_domain)` + composite FK `(category_id, asset_domain) REFERENCES asset_categories(id, asset_domain)`, or enforce via a `BEFORE INSERT OR UPDATE` trigger that inherits/validates `asset_domain` from `asset_categories`.

### 3.3 Inventory Tracking Modes & Relationship with Serialized CIs
- **Strict Separation:**
  - `configuration_items` is the sole system of record for **individually managed / serialized assets** (each has a unique 11-digit `ci_reference`, lifecycle, ownership, assignment, and GIS coordinates).
  - `inventory_catalog_items` (`tracking_mode IN ('BULK', 'CONSUMABLE')`), `stock_batches`, `stock_movements`, and `consumables_usage` manage **non-serialized bulk quantities and consumables** (e.g., cable drums, connectors, bolts, splice sleeves).
- **Operational Bridge:**
  - `equipment_issues` links `configuration_items.id` to technicians for individual tool/equipment check-out and return.
  - `inventory_catalog_items` intentionally has **no** `SERIALIZED` tracking mode, preventing accidental mixing of bulk stock counts with individual CMDB Configuration Items.

### 3.4 Sequence Exhaustion & Reference Non-Reuse
- **Capacity:** `ci_reference_seq` spans `1` to `99,999,999,999` (`~100 billion` unique 11-digit references) with `NO CYCLE` (PostgreSQL default, and can be explicitly stated in SQL) and `CACHE 1`.
- **Exhaustion Behavior:** If `99,999,999,999` were ever reached, PostgreSQL raises an explicit `nextval: reached maximum value of sequence "ci_reference_seq"` error rather than wrapping around and colliding with `00000000001`.
- **Non-Reuse:** `configuration_items` uses soft deletion (`deleted_at`) and `ON DELETE RESTRICT` on all operational/history FKs, so issued references remain permanently occupied in `uq_configuration_items_ci_reference`.
- **Optional Hardening:** Add a `BEFORE UPDATE` trigger on `configuration_items` raising an exception if `NEW.ci_reference <> OLD.ci_reference` to guarantee immutability at the database engine level.

### 3.5 Migration Safety for Existing Records
- **Non-Destructive Additive Migration:** Every statement in `0001_reflective_eternals.sql` is additive (`CREATE TABLE`, `ADD COLUMN ... DEFAULT ...`, `CREATE INDEX`, `ADD CONSTRAINT`). No tables or columns are dropped, and no existing rows are deleted.
- **Safe Defaults for Existing Rows:**
  - `asset_categories.asset_domain` and `configuration_items.asset_domain` default to `'OPERATIONAL_ASSET'` (`NOT NULL`), avoiding table-rewrite failures on existing rows (PostgreSQL 11+ fast default).
  - `inventory_catalog_items.tracking_mode` defaults to `'BULK'` (`NOT NULL`).
  - `external_id`, `supplier_code`, and `legacy_reference` are nullable, so existing CIs remain valid without backfill.
- **Post-Migration Data Backfill (if existing rows exist):**
  - Update `asset_categories.asset_domain = 'IT_EQUIPMENT'` for `code = 'IT_EQUIPMENT'` (and corresponding CIs).
  - Backfill `ci_business_pillars` from `configuration_items(id, business_pillar_id, true)` using `ON CONFLICT DO NOTHING`.

### 3.6 Organisation-Scoped External Identifier Uniqueness
- **Design:** `serial_number`, `external_id`, and `legacy_reference` are constrained by **partial unique B-Tree indexes** scoped to `organisation_id`:
  - `uq_configuration_items_org_serial (organisation_id, serial_number) WHERE serial_number IS NOT NULL`
  - `uq_configuration_items_org_external_id (organisation_id, external_id) WHERE external_id IS NOT NULL`
  - `uq_configuration_items_org_legacy_ref (organisation_id, legacy_reference) WHERE legacy_reference IS NOT NULL`
- **Why Partial & Org-Scoped:**
  - Partial (`WHERE ... IS NOT NULL`) allows multiple CIs without a serial/external/legacy ID to coexist without `NULL` collision.
  - Org-scoped (`organisation_id, ...`) enforces strict multi-tenant isolation so two distinct organisations can independently import assets with overlapping supplier/legacy IDs, while preventing duplicates within the same organisation.
  - `supplier_code` is intentionally **not** unique because many assets share the same supplier or supplier SKU.
  - In contrast, `ci_reference` is **globally unique** across the entire platform (`uq_configuration_items_ci_reference`).
