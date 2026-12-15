# Enegry Monitor — Admin Panel Integration Report

**Branch:** `feat/admin-panel-stitch-integration`  
**Design Reference:** `stitch_energy_monitor_dashboard.zip` (preserved untouched in project root)  
**Framework:** Next.js 15 App Router + React 19 + TypeScript (`apps/admin`)

---

## 1. Integrated Screens & Routes (7/7)

| # | Interface | Next.js Route | Original Stitch Export | Design Preservation |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Operations Dashboard | `/` | `admin_operations_responsive/code.html` | **100% exact** (layout, Tailwind tokens, `Outfit`/`Geist`/`Geist Mono`, Material Symbols, spacing, badges, responsive breakpoints) |
| 2 | Planning & Dispatch | `/planning` | `planning_calendar_dispatch/code.html` | **100% exact** |
| 3 | GIS & Network Assets | `/gis` | `gis_network_assets_map/code.html` | **100% exact** |
| 4 | CMDB Asset Registry | `/cmdb` | `cmdb_asset_ci_registry/code.html` | **100% exact** |
| 5 | Inventory & Warehouse | `/inventory` | `inventory_warehouse_stock/code.html` | **100% exact** |
| 6 | Supervisor QA & Incidents | `/qa-incidents` | `supervisor_qa_incident_escalation/code.html` | **100% exact** |
| 7 | Settings & RBAC | `/settings` | `role_permission_bilingual_admin_settings/code.html` | **100% exact** |

- **Work Orders navigation item:** Preserved intact in the sidebar navigation without inventing a new screen.
- **FR / EN bilingual switching:** Synchronized across all 7 routes via `StitchScreen` + `localStorage`.

---

## 2. Backend API Integration vs. Isolated Mock Data

- **Production API Client (`apps/admin/src/lib/api-client.ts`):** Wired strictly to existing `@enegry-monitor/api` contracts (`/api/v1/health`, `/api/v1/auth/me`, `/api/v1/organisation/*`, `/api/v1/cmdb/configuration-items`, `/api/v1/inventory/catalog`, `/api/v1/operations/*`, `/api/v1/gis/locations`, `/api/v1/sync/audit-events`).
- **Isolated Mock Data (`apps/admin/src/lib/mock-data.ts`):** Strictly isolated from `ApiClient`.
- **Missing Backend Endpoints (Documented — Not Invented):**
  1. `GET /api/v1/operations/dashboard/summary` — KPIs, 6-pillar breakdown, SLA counters
  2. `GET /api/v1/operations/dispatch/board` — Calendar & technician dispatch grid
  3. `GET /api/v1/gis/network/topology` — GeoJSON layers for Fibre, BTS, HV/LV, IRVE
  4. `GET /api/v1/cmdb/export` & `POST /api/v1/cmdb/imports/commit` — Bulk XLSX commit
  5. `GET /api/v1/inventory/stock-levels` — Warehouse stock summary & low-stock alerts
  6. `GET /api/v1/operations/qa/queue` — Supervisor QA review & escalation queue
  7. `GET /api/v1/rbac/roles` & `PUT /api/v1/rbac/roles/:id/permissions` — RBAC matrix management
