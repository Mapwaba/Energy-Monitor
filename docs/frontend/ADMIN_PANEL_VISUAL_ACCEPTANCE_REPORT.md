# Enegry Monitor — Admin Panel Visual Acceptance & Preview Report

**Branch:** `feat/admin-panel-stitch-integration` (pushed to `origin`, not merged)  
**Screenshots Directory:** `docs/frontend/screenshots/` (`01-operations-desktop.png` … `07-settings-mobile.png`)  
**Confirmed Vercel Preview URL:** https://enegry-monitor-admin-preview-1eam5dvsf-bmapwabantoro-7094.vercel.app

## 1. Visual & Functional Summary (All 7 Routes, 14 Screenshots)
- **Desktop (`1440 × 900`) & Mobile (`390 × 844`):** Captured and host-verified for `/`, `/planning`, `/gis`, `/cmdb`, `/inventory`, `/qa-incidents`, and `/settings`.
- **Design Preservation:** 1:1 reproduction of the unmodified Stitch HTML exports (`#F7F9FB`, `#00142F`, `#1D4ED8`, `Outfit`, `Geist`, `Geist Mono`, `Material Symbols Outlined`), zero document-level horizontal overflow, vertical scrolling verified on all routes.
- **Navigation & `Work Orders`:** App Router navigation verified across all 7 routes; `Work Orders` (`[data-i18n="navWO"]`) preserved inertly without inventing an undocumented screen.
- **Bilingual `FR` / `EN` Switching & Persistence:** Verified switching on `/`, persistence across `/cmdb` and `/settings`, and persistence across full browser reload via `localStorage` (`enegry_admin_locale`).
- **Browser Console Errors:** `0` JavaScript console errors and `0` failed local HTTP requests across all 7 routes.
- **Upstream Stitch Asset Discrepancy Reported (Untouched):** On `/qa-incidents`, two external `https://lh3.googleusercontent.com/aida/...` image URLs (`Cabinet before splice`, `Cabinet after splice`) in the supplied `supervisor_qa_incident_escalation/code.html` no longer resolve upstream and render broken-image placeholders. Preserved untouched as a documented issue (no replacement photographs invented; original Stitch HTML unmodified). **Remediation plan:** Replace with approved local or S3-compatible verification assets (`S3StorageService` `verifications/` prefix) when live QA evidence endpoints are wired.

## 2. Technical Wrapper Corrections Applied Before Acceptance
1. Explicit inline `100vw × 100vh` sizing on `<main>` and `100% × 100%` on `<iframe>` in `apps/admin/src/components/StitchScreen.tsx` (outer Next.js shell intentionally omits Tailwind so inner Stitch Tailwind config remains isolated).
2. Semantic `data-i18n` / `href` navigation resolution in `apps/admin/src/lib/routes.ts` (`resolveStitchNavElement`) to avoid Material Symbol ligature text collisions and support both `EN` and `FR` labels.
3. Automatic restoration of `localStorage.getItem('enegry_admin_locale')` on iframe load via native `button[data-lang]` click dispatch.
4. Self-contained `apps/admin/tsconfig.json` for isolated preview builds (`pnpm --filter @enegry-monitor/admin typecheck` 0 errors; `next build` 10/10 static pages).

## 3. Preview Deployment & Access Requirements
- **Preview URL (`environment: "preview"`, `READY`):** https://enegry-monitor-admin-preview-1eam5dvsf-bmapwabantoro-7094.vercel.app
- **Access Control:** Protected by Vercel Authentication (`vercel_authentication`, `HTTP 302` to Vercel SSO, `X-Robots-Tag: noindex`). Sign in as `bmapwabantoro-7094` or generate a shareable visitor link from the Vercel dashboard/toolbar to share externally.
- **Isolation:** Dedicated `enegry-monitor-admin-preview` project; zero secrets/env vars, zero database connection, and zero changes to existing projects or `main`.
