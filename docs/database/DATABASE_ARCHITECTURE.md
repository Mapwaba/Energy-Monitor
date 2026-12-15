# Enegry Monitor — Database Architecture & Strategy

**Database Engine:** PostgreSQL 16 + PostGIS 3.4  
**ORM / Migrations:** Drizzle ORM + Drizzle Kit (SQL migrations)  
**Diagrams:** [erd.mmd](./diagrams/erd.mmd) · [architecture.mmd](./diagrams/architecture.mmd) · [import-workflow.mmd](./diagrams/import-workflow.mmd)

---

## 1. Domain Overview (8 Domains, 57 Tables — Foundation v0.3)

| Domain | Tables |
| :--- | :--- |
| **A. Identity & Security** | `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `teams`, `team_members`, `sessions`, `devices` |
| **B. Organisation** | `organisations`, `business_pillars`, `regions`, `operational_zones`, `sites` |
| **C. CMDB & Asset Management** | `asset_categories`, `asset_subcategories`, `ci_classes`, `configuration_items`, `ci_business_pillars`, `ci_relationships`, `ci_attributes`, `asset_lifecycle_events`, `asset_assignments`, `asset_ownership_records`, `asset_history` |
| **D. Inventory** | `inventory_catalog_items`, `warehouses`, `stock_locations`, `stock_batches`, `stock_movements`, `equipment_issues`, `consumables_usage` |
| **E. Field Operations** | `work_orders`, `tasks`, `task_assignments`, `task_activities`, `work_schedules`, `technician_time_entries`, `verification_records`, `incidents`, `outages` |
| **F. GPS & GIS (PostGIS)** | `geographic_locations`, `gps_events`, `geofences`, `asset_coordinates`, `technician_location_history` |
| **G. Excel Import Management** | `import_batches`, `import_column_mappings`, `import_staging_rows`, `import_validation_results`, `import_errors`, `import_history` |
| **H. Audit & Synchronization** | `audit_events`, `activity_history`, `sync_operations`, `device_sync_state`, `notifications` |

---

## 2. Primary & Foreign Key Strategy

- **Primary Keys:** Every internal entity uses `uuid` (`gen_random_uuid()` default) as its primary key (`id`). This guarantees globally unique IDs safe for offline mobile creation and multi-device synchronization without central sequence contention.
- **Exception — Mandatory CI Reference:** `configuration_items` still uses `id UUID PRIMARY KEY` internally, and exposes `ci_reference VARCHAR(11) NOT NULL UNIQUE` generated from a dedicated PostgreSQL sequence (`ci_reference_seq`) via `lpad(nextval('ci_reference_seq')::text, 11, '0')` with `CHECK (ci_reference ~ '^[0-9]{11}$')`.
- **Multi-Tenant Boundary:** All tenant-owned tables include `organisation_id UUID NOT NULL REFERENCES organisations(id)` to enforce organisation-level isolation in queries and future Row-Level Security (RLS) policies.
- **Referential Integrity:**
  - `ON DELETE RESTRICT` on business-critical references (organisations, pillars, categories, configuration items, warehouses) so historical records are never silently orphaned.
  - `ON DELETE CASCADE` only on tightly-coupled child tables (e.g., `role_permissions`, `team_members`, `import_staging_rows`, `import_errors`).
  - Soft deletion (`deleted_at TIMESTAMPTZ`) on core entities (`users`, `sites`, `configuration_items`, `work_orders`) to preserve audit trails and ensure issued `ci_reference` values are never reused.

---

## 3. Indexing & Uniqueness Strategy

- **Natural Unique Keys (Scoped by Organisation):**
  - `organisations(code)` — globally unique.
  - `business_pillars(organisation_id, code)` — unique per org.
  - `users(organisation_id, email)` — unique per org.
  - `roles(organisation_id, code)` — unique per org.
  - `permissions(code)` — globally unique.
  - `configuration_items(ci_reference)` — **globally unique** 11-digit opaque reference.
  - `configuration_items(organisation_id, serial_number)` — partial unique index (`WHERE serial_number IS NOT NULL`) to prevent duplicate serials.
  - `devices(organisation_id, device_identifier)` — unique per org.
- **Operational & Lookup Indexes:**
  - B-Tree composite indexes on `(organisation_id, status)`, `(organisation_id, business_pillar_id)`, `(organisation_id, created_at DESC)` on high-volume tables (`configuration_items`, `work_orders`, `tasks`, `audit_events`, `sync_operations`).
  - `GIN` index on `ci_attributes(value_json)` and `audit_events(metadata)` for flexible attribute and audit queries.
- **Spatial Indexes (PostGIS):**
  - `GIST` indexes on `geographic_locations(geom)`, `geofences(boundary)`, `asset_coordinates(geom)`, `gps_events(geom)`, and `technician_location_history(geom)` using SRID `4326` (WGS 84).

---

## 4. Bilingual Design (French / English)

All master-data and classification tables (`business_pillars`, `asset_categories`, `asset_subcategories`, `ci_classes`, `permissions`, `notifications`) store explicit `name_en` and `name_fr` (and `description_en` / `description_fr`) columns so both Admin and Technician apps render native French and English without brittle runtime translation lookups.

---

## 5. Offline Synchronization & Auditability

- `sync_operations` records idempotent client-generated operations (`client_operation_id UUID UNIQUE`, `entity_type`, `entity_id`, `operation_type`, `payload`, `status`, `conflict_details`).
- `device_sync_state` tracks per-device `last_pull_at`, `last_push_at`, and `server_cursor`.
- `audit_events` is append-only, capturing `actor_user_id`, `action`, `entity_type`, `entity_id`, `before_state`, `after_state`, `ip_address`, and `created_at`.
