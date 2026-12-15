# Enegry Monitor — GitHub–Vercel Integration & API Build Repair Report

**Project:** Enegry Monitor — KingTech Energie SARL  
**GitHub Repository:** `https://github.com/Mapwaba/Energy-Monitor`

---

### A. Repository Baseline
- **Starting Branch:** `feat/admin-panel-stitch-integration` (`b6ba81c06ebf83cbc2be9d63c26a1b3f1823c5ea`)
- **`main` Branch HEAD (Unchanged & Unmerged):** `8e33935312fcd51cf9b9a7e4a9904d5ae27a5332`
- **Admin Panel Branch Integrity:** `feat/admin-panel-stitch-integration` remains untouched at `b6ba81c06ebf83cbc2be9d63c26a1b3f1823c5ea`, unmerged into `main` (`git merge-base --is-ancestor` exit code `1`).
- **API Repair Branch:** `fix/vercel-api-workspace-build` (branched from `origin/main` at `8e33935`, validated code commit `87c7c85dc85dc6ca11b46b4159b452f709e7ca72`, PR #1: `https://github.com/Mapwaba/Energy-Monitor/pull/1`, unmerged).

---

### B. GitHub–Vercel Integration
- **Repository Connection:** `https://github.com/Mapwaba/Energy-Monitor` connected to Vercel team `bmapwabantoro-7094`.
- **Projects Audited:**
  1. `enegry-monitor-admin-preview` (`prj_xqyDPmiP8OgnsDvs7e0aXZGNzeUA`, `Root Directory: .`, untouched).
  2. `api` (`prj_r1Wh8gf9KzVvwKr5EOgW1KWfqpDw`, `Root Directory: apps/api`, `Framework Preset: nestjs`, `Build Command: None` -> runs `pnpm run build` inside `apps/api`, `Install Command: None` -> runs `pnpm install` at monorepo root, `Output Directory: None`, `Node.js Version: 26.x`).
- **Automatic Deployment Behaviour:** Pushing to GitHub automatically triggers Preview deployments on `bmapwabantoro-7094/api`.
- **Remaining Configuration Limitations:** `vercel_authentication` (Vercel SSO) is enabled on Preview deployments, so unauthenticated HTTP requests to `/api/v1/health` return `302` to Vercel SSO (`X-Robots-Tag: noindex`).

---

### C. Root-Cause Analysis
1. **Original Errors:**
   - `TS2307: Cannot find module '@enegry-monitor/database' or its corresponding type declarations.` across 8 files (`database.module.ts`, `auth.module.ts`, `cmdb.module.ts`, `field-operations.module.ts`, `gis.module.ts`, `inventory.module.ts`, `organisation.module.ts`, `sync.module.ts`).
   - `TS7006: Parameter '...' implicitly has an 'any' type.` on `tx`, `c`, `p`, `e` in `auth.module.ts`, `cmdb.module.ts`, and `inventory.module.ts`.
   - Runtime ESM defect: `node apps/api/dist/main.js` failed with `ERR_MODULE_NOT_FOUND` because `"type": "module"` was combined with extensionless relative imports emitted by `tsc` (`"module": "ESNext"`, `"moduleResolution": "Bundler"`).
2. **Verified Cause of `TS2307`:** `packages/database/dist/` is gitignored. On Vercel (`Root Directory: apps/api`), `apps/api/package.json` `"build"` ran `tsc -p tsconfig.json` directly without building `@enegry-monitor/database` first, so `./dist/index.js` and `./dist/index.d.ts` did not exist in the clean build container.
3. **Verified Cause of `TS7006`:** `DatabaseClient` is `ReturnType<typeof createDb>['db']`. Because `@enegry-monitor/database` failed to resolve (`TS2307`), `DatabaseClient` collapsed to `any`, removing contextual types for `tx` in `this.db.transaction(async (tx) => ...)` and `c`/`p`/`e` in `cats.map(...)`, `pillars.map(...)`, `existing.map(...)` under `"strict": true`.

---

### D. Changes Implemented
- `packages/database/tsconfig.build.json` *(new)*: Compiles library entrypoints (`src/index.ts`, `src/import-validator.ts`, `src/seed.ts`, `src/schema/**/*.ts`) to CommonJS (`"module": "CommonJS"`, `"moduleResolution": "node"`), excluding test/CLI scripts while keeping `tsconfig.json` intact for `typecheck` and `drizzle-kit`.
- `packages/database/package.json`: Added `"exports"` map (`types`, `require`, `default` -> `./dist/index.*`) and updated `"build"` to `tsc -p tsconfig.build.json` + write `dist/package.json` (`{"type": "commonjs"}`) so Node.js, Vitest, `tsx`, and NestJS all resolve `@enegry-monitor/database` cleanly.
- `apps/api/tsconfig.json` & `apps/api/tsconfig.build.json` *(new)*: Set `"module": "CommonJS"`, `"moduleResolution": "node"` (NestJS standard) and excluded `*.spec.ts`/`*.test.ts` from `dist/` build output while keeping them in `typecheck`.
- `apps/api/package.json`: Removed `"type": "module"`, added `"main": "./dist/main.js"`, `"start": "node dist/main.js"`, and updated `"build"` / `"typecheck"` to run `pnpm --filter "@enegry-monitor/api^..." build` before `tsc`.
- `package.json` (root): Added `"build"`, `"build:database"`, `"build:api"`, `"api:test"`, and updated `"typecheck"` to build `@enegry-monitor/database` before `pnpm -r typecheck`.

---

### E. Validation Results
- **Clean-Environment Database + API Build (`pnpm --filter @enegry-monitor/api build` after deleting `dist/`):** **PASS** (`0` errors)
- **Root Typecheck (`pnpm typecheck`):** **PASS** (`0` errors)
- **Database Static/Schema Tests (`pnpm db:test` locally):** **30 passed**, 11 skipped (live PG tests gated locally)
- **API Unit & Security Tests (`pnpm api:test` locally):** **8 passed**, 0 failed
- **Local Compiled Runtime Boot (`node apps/api/dist/main.js` + `GET /api/v1/health`):** **PASS** (`{"status":"ok","service":"enegry-monitor-api",...}`)
- **GitHub Actions (`backend-ci.yml` Run `49584311923` on `87c7c85`, `pull_request`):** **PASS** — all steps green including **live PostgreSQL 16 + PostGIS 3.4 integration tests**!
- **Admin Panel Regression:** Untouched (`0` files modified in `apps/admin`).

---

### F. Vercel Deployment
- **Project Name:** `api` (`prj_r1Wh8gf9KzVvwKr5EOgW1KWfqpDw`)
- **Branch:** `fix/vercel-api-workspace-build`
- **Commit SHA:** `87c7c85dc85dc6ca11b46b4159b452f709e7ca72`
- **Deployment ID:** `dpl_6ZuEib8g48iDVFP846Hfsxsyfr9a`
- **Preview URL:** `https://api-4oeyhyy6s-bmapwabantoro-7094.vercel.app` (alias: `https://api-git-fix-vercel-api-workspace-build-bmapwabantoro-7094.vercel.app`)
- **Deployment Status:** **`● Ready`** (`Preview`, `31s`, `λ index (1.67MB) [iad1]`)
- **API Health-Check Result:** Protected by Vercel SSO (`HTTP 302` to `vercel.com/sso-api` with `X-Robots-Tag: noindex`); local compiled `node apps/api/dist/main.js` returned `200 OK` on `/api/v1/health`.

---

### G. Security and Isolation Confirmations
- No Production deployment performed.
- No Production credentials added (`vercel env ls` empty).
- No shared development database modified.
- No migrations executed.
- No Neon connection introduced.
- Admin Panel branch (`feat/admin-panel-stitch-integration`) untouched at `b6ba81c06ebf83cbc2be9d63c26a1b3f1823c5ea`.

---

### H. Outstanding Issues
- Preview URL `/api/v1/health` is gated by `vercel_authentication` SSO; authenticated Vercel session or bypass token is required to probe `/api/v1/health` externally.
- PR #1 (`fix/vercel-api-workspace-build` → `main`) remains open and unmerged awaiting your explicit approval.
