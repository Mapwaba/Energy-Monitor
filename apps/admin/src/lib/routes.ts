export type AdminRouteKey =
  | 'operations'
  | 'work-orders'
  | 'planning'
  | 'gis'
  | 'cmdb'
  | 'inventory'
  | 'qa-incidents'
  | 'settings';

export interface AdminRouteDef {
  key: AdminRouteKey;
  path: string;
  sourceFolder: string;
  labelEn: string;
  labelFr: string;
  requiredPermission: string;
}

export const ADMIN_ROUTES: readonly AdminRouteDef[] = [
  {
    key: 'operations',
    path: '/',
    sourceFolder: 'admin_operations_responsive',
    labelEn: 'Operations Dashboard',
    labelFr: 'Tableau des Opérations',
    requiredPermission: 'ops:read',
  },
  {
    key: 'planning',
    path: '/planning',
    sourceFolder: 'planning_calendar_dispatch',
    labelEn: 'Planning & Dispatch',
    labelFr: 'Planification & Dispatch',
    requiredPermission: 'ops:read',
  },
  {
    key: 'gis',
    path: '/gis',
    sourceFolder: 'gis_network_assets_map',
    labelEn: 'GIS & Network Assets',
    labelFr: 'SIG & Actifs Réseau',
    requiredPermission: 'gis:read',
  },
  {
    key: 'cmdb',
    path: '/cmdb',
    sourceFolder: 'cmdb_asset_ci_registry',
    labelEn: 'CMDB Asset Registry',
    labelFr: 'Registre CMDB',
    requiredPermission: 'cmdb:read',
  },
  {
    key: 'inventory',
    path: '/inventory',
    sourceFolder: 'inventory_warehouse_stock',
    labelEn: 'Inventory & Warehouse',
    labelFr: 'Inventaire & Entrepôts',
    requiredPermission: 'inventory:read',
  },
  {
    key: 'qa-incidents',
    path: '/qa-incidents',
    sourceFolder: 'supervisor_qa_incident_escalation',
    labelEn: 'Supervisor QA & Incidents',
    labelFr: 'QA Superviseur & Incidents',
    requiredPermission: 'ops:read',
  },
  {
    key: 'settings',
    path: '/settings',
    sourceFolder: 'role_permission_bilingual_admin_settings',
    labelEn: 'Settings & RBAC',
    labelFr: 'Paramètres & RBAC',
    requiredPermission: 'org:read',
  },
] as const;

/**
 * Maps a clicked navigation element in the supplied Stitch HTML exports to Next.js routes
 * using semantic href / data-i18n attributes (locale-independent across EN and FR).
 * Returns null for 'navWO' (Work Orders) so the nav item remains preserved without inventing a screen.
 */
export function resolveStitchNavElement(el: Element): { path: string | null; isWorkOrders: boolean } {
  const i18nSpan = el.querySelector('[data-i18n]');
  const i18nKey = i18nSpan?.getAttribute('data-i18n') ?? el.getAttribute('data-i18n') ?? '';
  const href = (el.getAttribute('href') ?? '').toLowerCase();

  if (i18nKey === 'navWO') {
    return { path: '/work-orders', isWorkOrders: true };
  }
  if (i18nKey === 'navPlan') {
    return { path: '/planning', isWorkOrders: false };
  }
  if (i18nKey === 'navOps' || href === '#operations') {
    return { path: '/', isWorkOrders: false };
  }
  if (i18nKey === 'navGIS' || href === '#gis') {
    return { path: '/gis', isWorkOrders: false };
  }
  if (i18nKey === 'navCMDB' || href === '#cmdb') {
    return { path: '/cmdb', isWorkOrders: false };
  }
  if (i18nKey === 'navInv' || href === '#inventory') {
    return { path: '/inventory', isWorkOrders: false };
  }
  if (i18nKey === 'navQA' || href === '#qa') {
    return { path: '/qa-incidents', isWorkOrders: false };
  }
  if (i18nKey === 'navSettings' || href === '#settings') {
    return { path: '/settings', isWorkOrders: false };
  }
  return { path: null, isWorkOrders: false };
}
