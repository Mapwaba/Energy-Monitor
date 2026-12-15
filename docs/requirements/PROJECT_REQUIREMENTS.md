# Enegry Monitor — Project Technical Requirements Reference

**Client:** KingTech Energie SARL  
**Platform:** Enegry Monitor (Field Service Management & CMDB Platform)  
**Workstream:** W1 — Database & Architecture Foundation  
**Status:** Baseline Specification (Drafted from Workstream W1 Brief)

---

## 1. Executive Summary

**Enegry Monitor** is a bilingual (French / English) Field Service Management (FSM), CMDB/Asset Management, Inventory, and GIS-enabled operations platform built for **KingTech Energie SARL**. It supports both **Admin** (web) and **Technician** (mobile, offline-first) interfaces across multiple devices, with strict organisation/role-based data boundaries, full audit trails, and bulk Excel asset import capabilities.

---

## 2. Six Business Pillars

All operational, asset, inventory, and scheduling workflows must support the following six business pillars:

| Code | English Name | French Name |
| :--- | :--- | :--- |
| `FIBRE_OPTICS` | Fibre Optics | Fibre Optique |
| `BTS_NETWORKS` | BTS Networks | Réseaux BTS |
| `ELECTRICITY_HV_LV` | Electricity — High and Low Voltage | Électricité — Haute et Basse Tension |
| `CIVIL_ENGINEERING` | Civil Engineering | Génie Civil |
| `SECURITY_SYSTEMS` | Security Systems — CCTV, Alarms and Access Control | Systèmes de Sécurité — Vidéosurveillance, Alarmes et Contrôle d'Accès |
| `IRVE` | IRVE — Electric Vehicle Charging Infrastructure | IRVE — Infrastructure de Recharge de Véhicules Électriques |

---

## 3. Core Functional Capabilities

- **Bilingual Support:** French (`fr`) and English (`en`) across UI labels, domain classifications, categories, and notifications.
- **Dual Interfaces:**
  - **Admin Web Portal** (Next.js) — planned for subsequent workstreams.
  - **Technician Mobile App** (React Native + Expo) — planned for subsequent workstreams.
- **Multi-Device & Offline-First Operations:** Local mobile state, queued sync operations, per-device sync watermarks, and conflict-aware server reconciliation.
- **GPS & GIS:** PostGIS spatial storage for sites, assets, geofences, GPS events, and technician location history.
- **Role-Based Access Control (RBAC):** Organisation-scoped users, roles, granular permissions, teams, sessions, and registered devices.
- **CMDB & Asset Management:** Hierarchical classification, mandatory 11-digit CI reference standard, lifecycle tracking, ownership, assignments, relationships, and typed/configurable attributes.
- **Inventory Management:** Multi-warehouse stock, locations, batches, transactional stock movements, equipment issue/return, and consumables.
- **Field Operations:** Work orders, tasks, assignments, activities, schedules, technician time entries, verification records, incidents, and outages.
- **Excel Bulk Asset Import (XLSX):** Upload, column mapping, preview, validation, duplicate detection, reference/category/pillar checks, row-level errors, explicit confirmation (never silent overwrite), downloadable standard template, and import audit history.
- **Audit & Compliance:** Immutable audit events, activity history, and server-side authorization.

---

## 4. Technology Baseline

| Layer | Technology |
| :--- | :--- |
| Language | TypeScript (strict mode) |
| Architecture | Modular Monorepo (`pnpm` workspaces) — no unnecessary microservices |
| Backend | NestJS |
| Database | PostgreSQL 16 + PostGIS 3.4 |
| ORM & Migrations | Drizzle ORM + Drizzle Kit + versioned SQL migrations |
| Background Jobs & Cache | Redis + BullMQ |
| Object Storage | S3-compatible object storage architecture |
| Technician Mobile | React Native + Expo (future workstream) |
| Admin Web | Next.js (future workstream) |

---

## 5. Mandatory Configuration Item (CI) Identification Standard

Every individual Configuration Item (`configuration_items.ci_reference`) MUST adhere to:

- **Format:** Exactly 11 decimal digits, e.g. `00000000001`.
- **Storage Type:** `VARCHAR(11)` (never an integer type).
- **Generation:** Database-controlled PostgreSQL sequence (`ci_reference_seq`) formatted via `lpad(nextval('ci_reference_seq')::text, 11, '0')`.
- **Uniqueness:** Enforced via `UNIQUE` constraint at the database level.
- **Validation:** Enforced via database `CHECK (ci_reference ~ '^[0-9]{11}$')` and application-level regex `^[0-9]{11}$`.
- **Non-Reuse:** Issued references are never reused, even if a CI is retired or soft-deleted.
- **Opaque Identifier:** Must **not** encode category, class, or business pillar.

---

## 6. CMDB Classification Hierarchy

Hierarchical model: **Asset Category → Asset Subcategory / CI Class → Configuration Item**, linked to applicable **Business Pillar(s)**, **Status**, **Lifecycle**, and **Typed/Configurable Attributes**.

Initial categories include:
1. **IT Equipment:** Computers, Laptops, Screens, Keyboards, Mouse, Laptop bags, Mobile phones, SIM cards, Accessories.
2. **Telecom:** Routers, Switches, Cabinets, Optical fibre equipment, Connectors, ONT / OLT.
3. **BTS:** Antennas, Radio equipment, Transmission equipment, BTS infrastructure.
4. **Electrical:** Transformers, Distribution panels, Circuit breakers, Meters, Electrical accessories.
5. **Civil Engineering:** Ducts, Poles, Infrastructure structures, Civil work assets.
6. **Security:** CCTV cameras, NVR / DVR, Alarms, Access control devices.
7. **IRVE:** EV charging stations, Charging connectors, Charging controllers.
8. **Tools and Instruments:** OTDR, Fibre splicers, Multimeters, Testing equipment.

---

## 7. Security & Engineering Rules

- UUID (`uuid`) primary keys for all internal database entities.
- Organisation-scoped multi-tenant boundaries (`organisation_id`) and server-side RBAC.
- Database-level integrity constraints (FKs, `CHECK`, `UNIQUE`, `NOT NULL`).
- Parameterized queries only (via Drizzle ORM).
- Transactional execution for Excel imports and inventory movements.
- No secrets committed to source code (`.env.example` only).
- Automated migration and schema validation tests.

---

## 8. Workstream W1 Execution Boundaries

- **In Scope:** Project documentation, modular monorepo scaffold, complete database architecture, Mermaid ERD & architecture diagrams, Drizzle ORM schemas, SQL migrations, seed data (6 pillars + initial CI categories/classes), Excel import template specification, local PostgreSQL/PostGIS dev environment setup, and automated schema/migration tests.
- **Out of Scope (W1):** Admin UI screens, Technician mobile UI screens, production deployment, production credentials, and synthetic customer operational data.
