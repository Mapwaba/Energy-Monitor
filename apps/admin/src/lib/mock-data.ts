/**
 * Isolated temporary mock data for Admin Panel views where backend endpoints
 * are not yet implemented. Kept strictly separate from production ApiClient.
 */
export const ADMIN_MOCK_STATUS = {
  notice:
    'Static Stitch reference data is displayed until the corresponding backend aggregation endpoints are implemented.',
  missingEndpoints: [
    'GET /api/v1/operations/dashboard/summary (KPIs, pillar breakdown, SLA counters)',
    'GET /api/v1/operations/dispatch/board (calendar & technician dispatch grid)',
    'GET /api/v1/gis/network/topology (GeoJSON layers for fibre, BTS, HV/LV, IRVE)',
    'GET /api/v1/cmdb/export & POST /api/v1/cmdb/imports/commit (bulk XLSX commit)',
    'GET /api/v1/inventory/stock-levels (warehouse stock summary & low-stock alerts)',
    'GET /api/v1/operations/qa/queue (supervisor QA review & escalation queue)',
    'GET /api/v1/rbac/roles & PUT /api/v1/rbac/roles/:id/permissions (RBAC matrix)',
  ],
} as const;
