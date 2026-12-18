'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

const LOCALE_STORAGE_KEY = 'enegry_admin_locale';
const SIDEBAR_COLLAPSED_KEY = 'enegry_admin_sidebar_collapsed';

type Locale = 'en' | 'fr';
type WoStatus = 'ALL' | 'IN_PROGRESS' | 'PENDING_DISPATCH' | 'VERIFICATION' | 'COMPLETED';
type PillarKey = 'ALL' | 'FIBRE' | 'BTS' | 'ELECTRICITY' | 'CIVIL' | 'SECURITY' | 'IRVE';

interface WorkOrderRow {
  id: string;
  titleEn: string;
  titleFr: string;
  pillar: Exclude<PillarKey, 'ALL'>;
  pillarEn: string;
  pillarFr: string;
  site: string;
  technician: string;
  status: Exclude<WoStatus, 'ALL'>;
  slaTarget: string;
}

const SAMPLE_WORK_ORDERS: WorkOrderRow[] = [
  {
    id: 'WO-2026-0412',
    titleEn: 'OTDR splice verification — Plateau Trunk B2',
    titleFr: 'Vérification soudure OTDR — Artère Plateau B2',
    pillar: 'FIBRE',
    pillarEn: 'Fibre Optics',
    pillarFr: 'Fibre Optique',
    site: 'Dakar Plateau — Node N14',
    technician: 'M. Diallo',
    status: 'IN_PROGRESS',
    slaTarget: 'Today 16:00',
  },
  {
    id: 'WO-2026-0413',
    titleEn: 'BTS Sector 2 antenna azimuth realignment',
    titleFr: 'Réalignement azimut antenne BTS Secteur 2',
    pillar: 'BTS',
    pillarEn: 'BTS Networks',
    pillarFr: 'Réseaux BTS',
    site: 'Pikine — Tower PK-08',
    technician: 'A. Ndiaye',
    status: 'PENDING_DISPATCH',
    slaTarget: 'Today 18:30',
  },
  {
    id: 'WO-2026-0414',
    titleEn: 'HV/LV transformer oil & breaker inspection',
    titleFr: 'Inspection disjoncteur & huile transformateur HT/BT',
    pillar: 'ELECTRICITY',
    pillarEn: 'Electricity HV/LV',
    pillarFr: 'Électricité HT/BT',
    site: 'Rufisque — Substation RS-03',
    technician: 'I. Sarr',
    status: 'VERIFICATION',
    slaTarget: 'Tomorrow 10:00',
  },
  {
    id: 'WO-2026-0415',
    titleEn: 'HDPE duct trenching & manhole reinforcement',
    titleFr: 'Tranchée fourreau PEHD & renforcement chambre',
    pillar: 'CIVIL',
    pillarEn: 'Civil Engineering',
    pillarFr: 'Génie Civil',
    site: 'Diamniadio — Corridor C4',
    technician: 'O. Ba',
    status: 'IN_PROGRESS',
    slaTarget: 'Tomorrow 14:00',
  },
  {
    id: 'WO-2026-0416',
    titleEn: 'IP CCTV & NVR failover commissioning',
    titleFr: 'Mise en service CCTV IP & bascule NVR',
    pillar: 'SECURITY',
    pillarEn: 'Security Systems',
    pillarFr: 'Sécurité',
    site: 'Almadies — Depot AD-01',
    technician: 'F. Sow',
    status: 'COMPLETED',
    slaTarget: 'Completed',
  },
  {
    id: 'WO-2026-0417',
    titleEn: '22kW AC EV charger OCPP commissioning',
    titleFr: 'Mise en service borne IRVE 22kW AC OCPP',
    pillar: 'IRVE',
    pillarEn: 'IRVE Charging',
    pillarFr: 'IRVE Recharge',
    site: 'Saly — Hub SL-02',
    technician: 'K. Faye',
    status: 'PENDING_DISPATCH',
    slaTarget: 'Tomorrow 12:00',
  },
];

const NAV_ITEMS = [
  { href: '/', icon: 'dashboard', labelEn: 'Operations', labelFr: 'Opérations', active: false },
  { href: '/work-orders', icon: 'assignment', labelEn: 'Work Orders', labelFr: 'Ordres de travail', active: true },
  { href: '/planning', icon: 'calendar_month', labelEn: 'Planning & Dispatch', labelFr: 'Planification & Dispatch', active: false },
  { href: '/gis', icon: 'map', labelEn: 'GIS & Assets', labelFr: 'SIG & Actifs', active: false },
  { href: '/cmdb', icon: 'dns', labelEn: 'CMDB Registry', labelFr: 'Registre CMDB', active: false },
  { href: '/inventory', icon: 'inventory_2', labelEn: 'Inventory', labelFr: 'Inventaire', active: false },
  { href: '/qa-incidents', icon: 'verified', labelEn: 'QA & Incidents', labelFr: 'QA & Incidents', active: false },
  { href: '/settings', icon: 'settings', labelEn: 'Settings & RBAC', labelFr: 'Paramètres & RBAC', active: false },
];

export default function WorkOrdersView() {
  const [locale, setLocale] = useState<Locale>('en');
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<WoStatus>('ALL');
  const [pillarFilter, setPillarFilter] = useState<PillarKey>('ALL');

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (savedLocale === 'fr' || savedLocale === 'en') setLocale(savedLocale);
      const savedCollapsed = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (savedCollapsed === 'true' || savedCollapsed === '1') setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLocale = (next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
    } catch {
      // ignore
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SAMPLE_WORK_ORDERS.filter((wo) => {
      if (statusFilter !== 'ALL' && wo.status !== statusFilter) return false;
      if (pillarFilter !== 'ALL' && wo.pillar !== pillarFilter) return false;
      if (!q) return true;
      return (
        wo.id.toLowerCase().includes(q) ||
        wo.titleEn.toLowerCase().includes(q) ||
        wo.titleFr.toLowerCase().includes(q) ||
        wo.site.toLowerCase().includes(q) ||
        wo.technician.toLowerCase().includes(q)
      );
    });
  }, [search, statusFilter, pillarFilter]);

  const fr = locale === 'fr';

  return (
    <div className="wo-shell">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
      />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap"
      />
      <style>{`
        .wo-shell {
          display: flex;
          flex-direction: row;
          width: 100%;
          min-height: 100dvh;
          background: #F7F9FB;
          color: #0F172A;
          font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          overflow-x: hidden;
        }
        .wo-sidebar {
          width: ${collapsed ? '76px' : '268px'};
          min-height: 100dvh;
          background: #00142F;
          color: #FFFFFF;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          padding: ${collapsed ? '20px 12px' : '20px 16px'};
          box-sizing: border-box;
          transition: width 180ms ease-out, padding 180ms ease-out;
          z-index: 40;
        }
        .wo-brand-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .wo-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .wo-logo {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #1D4ED8;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 13px;
          flex-shrink: 0;
        }
        .wo-brand-title { font-size: 14px; font-weight: 600; line-height: 1.2; }
        .wo-brand-sub { font-size: 11px; color: #94A3B8; }
        .em-desktop-collapse-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          border-radius: 6px;
          background: #0F294A;
          color: #FFFFFF;
          border: 0;
          cursor: pointer;
          flex-shrink: 0;
          transition: background-color 150ms ease;
        }
        .em-desktop-collapse-btn:hover { background: #1E3A5F; }
        .em-mobile-menu-btn {
          display: none;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border-radius: 6px;
          background: #0F294A;
          color: #FFFFFF;
          border: 0;
          cursor: pointer;
          flex-shrink: 0;
        }
        .wo-nav {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin-top: 24px;
        }
        .wo-nav-link {
          display: flex;
          align-items: center;
          justify-content: ${collapsed ? 'center' : 'flex-start'};
          gap: 10px;
          padding: ${collapsed ? '10px 8px' : '10px 12px'};
          border-radius: 8px;
          font-size: 13px;
          font-weight: 500;
          color: #CBD5E1;
          text-decoration: none;
          transition: background-color 150ms ease, color 150ms ease;
        }
        .wo-nav-link:hover { background: rgba(255,255,255,0.08); color: #FFFFFF; }
        .wo-nav-link.active { background: #1D4ED8; color: #FFFFFF; }
        .em-drawer-backdrop {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(0, 20, 47, 0.55);
          z-index: 50;
        }
        .em-drawer-close-btn {
          display: none;
          position: absolute;
          top: 12px;
          right: 12px;
          width: 34px;
          height: 34px;
          border-radius: 6px;
          background: #0F294A;
          color: #FFFFFF;
          border: 0;
          cursor: pointer;
          align-items: center;
          justify-content: center;
        }
        .wo-main {
          flex: 1 1 0%;
          min-width: 0;
          width: 100%;
          padding: 28px 32px;
          box-sizing: border-box;
          overflow-y: auto;
          animation: woFadeIn 180ms ease-out both;
        }
        @keyframes woFadeIn {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .wo-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
        }
        .wo-h1 { margin: 0; font-size: 24px; font-weight: 700; color: #0F172A; }
        .wo-subtitle { margin: 4px 0 0; font-size: 13px; color: #64748B; }
        .wo-lang-switch {
          display: inline-flex;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 8px;
          padding: 2px;
        }
        .wo-lang-btn {
          border: 0;
          background: transparent;
          padding: 5px 10px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          transition: background-color 150ms ease, color 150ms ease;
        }
        .wo-lang-btn.active { background: #00142F; color: #FFFFFF; }
        .wo-notice {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 16px;
          border-radius: 10px;
          background: #EFF6FF;
          border: 1px solid #BFDBFE;
          color: #1E3A8A;
          font-size: 12px;
          margin-bottom: 20px;
        }
        .wo-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 20px;
        }
        .wo-kpi-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          padding: 16px;
        }
        .wo-kpi-label { font-size: 12px; color: #64748B; font-weight: 500; }
        .wo-kpi-val { font-size: 24px; font-weight: 700; margin-top: 4px; font-family: monospace; }
        .wo-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          padding: 14px;
          margin-bottom: 20px;
        }
        .wo-input, .wo-select {
          border: 1px solid #CBD5E1;
          border-radius: 8px;
          padding: 8px 12px;
          font-size: 13px;
          background: #FFFFFF;
          color: #0F172A;
        }
        .wo-input { flex: 1 1 220px; min-width: 0; }
        .wo-table-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          overflow: hidden;
        }
        .wo-table-scroll {
          width: 100%;
          overflow-x: auto;
        }
        .wo-table {
          width: 100%;
          min-width: 720px;
          border-collapse: collapse;
          text-align: left;
        }
        .wo-table th {
          padding: 12px 16px;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #64748B;
          background: #F8FAFC;
          border-bottom: 1px solid #E2E8F0;
        }
        .wo-table td {
          padding: 12px 16px;
          font-size: 13px;
          border-bottom: 1px solid #F1F5F9;
        }
        .wo-badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 600;
        }
        @media (max-width: 1023px) {
          .wo-shell { flex-direction: column; }
          .wo-sidebar {
            width: 100% !important;
            min-height: auto !important;
            position: sticky;
            top: 0;
            padding: 12px 16px !important;
            z-index: ${drawerOpen ? 60 : 40};
          }
          .em-desktop-collapse-btn { display: none !important; }
          .em-mobile-menu-btn { display: inline-flex !important; }
          .wo-nav {
            display: ${drawerOpen ? 'flex' : 'none'};
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            width: 272px;
            max-width: 82vw;
            background: #00142F;
            margin-top: 0;
            padding: 60px 16px 24px;
            z-index: 60;
            overflow-y: auto;
            box-shadow: 0 20px 40px rgba(0,0,0,0.35);
          }
          .em-drawer-backdrop { display: ${drawerOpen ? 'block' : 'none'}; }
          .em-drawer-close-btn { display: ${drawerOpen ? 'inline-flex' : 'none'}; }
          .wo-main { padding: 16px; }
          .wo-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 540px) {
          .wo-kpi-grid { grid-template-columns: 1fr; }
        }
        @media (prefers-reduced-motion: reduce) {
          .wo-main, .wo-sidebar, .wo-nav-link, .wo-lang-btn, .em-desktop-collapse-btn {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <div
        id="em-drawer-backdrop"
        className="em-drawer-backdrop"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className="wo-sidebar">
        <div className="wo-brand-row">
          <div className="wo-brand">
            <img
              src="/kingtech-logo.jpg"
              alt="KingTech Energies"
              style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
            />
            {!collapsed && (
              <div>
                <div className="wo-brand-title">KingField-360</div>
                <div className="wo-brand-sub">KingTech Energie SARL</div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            className="em-desktop-collapse-btn"
            aria-label="Toggle sidebar"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              {collapsed ? 'chevron_right' : 'chevron_left'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="em-mobile-menu-btn"
            aria-label="Open navigation menu"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              menu
            </span>
          </button>
        </div>

        <nav className="wo-nav">
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="em-drawer-close-btn"
            aria-label="Close navigation menu"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
              close
            </span>
          </button>
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={`wo-nav-link ${item.active ? 'active' : ''}`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 19 }}>
                {item.icon}
              </span>
              {(!collapsed || drawerOpen) && <span>{fr ? item.labelFr : item.labelEn}</span>}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="wo-main">
        <div className="wo-header">
          <div>
            <h1 className="wo-h1">{fr ? 'Ordres de travail' : 'Work Orders'}</h1>
            <p className="wo-subtitle">
              {fr
                ? 'Suivi opérationnel des interventions terrain sur les 6 pôles métiers (aperçu lecture seule).'
                : 'Operational field intervention queue across all 6 business pillars (read-only preview).'}
            </p>
          </div>
          <div className="wo-lang-switch">
            <button
              type="button"
              onClick={() => toggleLocale('en')}
              className={`wo-lang-btn ${locale === 'en' ? 'active' : ''}`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => toggleLocale('fr')}
              className={`wo-lang-btn ${locale === 'fr' ? 'active' : ''}`}
            >
              FR
            </button>
          </div>
        </div>

        <div className="wo-notice">
          <span className="material-symbols-outlined" style={{ fontSize: 18, color: '#1D4ED8' }}>
            info
          </span>
          <div>
            <strong>{fr ? 'Interface de prévisualisation :' : 'Preview Shell:'}</strong>{' '}
            {fr
              ? 'Les données affichées sont des exemples statiques. La création, l’affectation et la persistance API seront connectées après validation.'
              : 'Displayed records are static sample data. Live API creation, dispatch assignment, and persistence will be wired after approval.'}
          </div>
        </div>

        <div className="wo-kpi-grid">
          <div className="wo-kpi-card">
            <div className="wo-kpi-label">{fr ? 'Total ordres' : 'Total Work Orders'}</div>
            <div className="wo-kpi-val">{SAMPLE_WORK_ORDERS.length}</div>
          </div>
          <div className="wo-kpi-card">
            <div className="wo-kpi-label">{fr ? 'En cours' : 'In Progress'}</div>
            <div className="wo-kpi-val" style={{ color: '#1D4ED8' }}>
              {SAMPLE_WORK_ORDERS.filter((w) => w.status === 'IN_PROGRESS').length}
            </div>
          </div>
          <div className="wo-kpi-card">
            <div className="wo-kpi-label">{fr ? 'À dispatcher' : 'Pending Dispatch'}</div>
            <div className="wo-kpi-val" style={{ color: '#D97706' }}>
              {SAMPLE_WORK_ORDERS.filter((w) => w.status === 'PENDING_DISPATCH').length}
            </div>
          </div>
          <div className="wo-kpi-card">
            <div className="wo-kpi-label">{fr ? 'Clôturés' : 'Completed'}</div>
            <div className="wo-kpi-val" style={{ color: '#059669' }}>
              {SAMPLE_WORK_ORDERS.filter((w) => w.status === 'COMPLETED').length}
            </div>
          </div>
        </div>

        <div className="wo-filters">
          <input
            type="search"
            className="wo-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={fr ? 'Rechercher par ID, site, technicien...' : 'Search by ID, site, technician...'}
          />
          <select
            className="wo-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as WoStatus)}
            aria-label="Filter by status"
          >
            <option value="ALL">{fr ? 'Tous les statuts' : 'All statuses'}</option>
            <option value="IN_PROGRESS">{fr ? 'En cours' : 'In Progress'}</option>
            <option value="PENDING_DISPATCH">{fr ? 'À dispatcher' : 'Pending Dispatch'}</option>
            <option value="VERIFICATION">{fr ? 'Vérification' : 'Verification'}</option>
            <option value="COMPLETED">{fr ? 'Clôturé' : 'Completed'}</option>
          </select>
          <select
            className="wo-select"
            value={pillarFilter}
            onChange={(e) => setPillarFilter(e.target.value as PillarKey)}
            aria-label="Filter by pillar"
          >
            <option value="ALL">{fr ? 'Tous les pôles' : 'All pillars'}</option>
            <option value="FIBRE">{fr ? 'Fibre Optique' : 'Fibre Optics'}</option>
            <option value="BTS">{fr ? 'Réseaux BTS' : 'BTS Networks'}</option>
            <option value="ELECTRICITY">{fr ? 'Électricité HT/BT' : 'Electricity HV/LV'}</option>
            <option value="CIVIL">{fr ? 'Génie Civil' : 'Civil Engineering'}</option>
            <option value="SECURITY">{fr ? 'Sécurité' : 'Security Systems'}</option>
            <option value="IRVE">{fr ? 'IRVE Recharge' : 'IRVE Charging'}</option>
          </select>
        </div>

        <div className="wo-table-card">
          <div className="wo-table-scroll">
            <table className="wo-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{fr ? 'Intervention' : 'Work Order'}</th>
                  <th>{fr ? 'Pôle' : 'Pillar'}</th>
                  <th>Site</th>
                  <th>{fr ? 'Technicien' : 'Technician'}</th>
                  <th>{fr ? 'Statut' : 'Status'}</th>
                  <th>SLA</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((wo) => (
                  <tr key={wo.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600, color: '#1D4ED8', whiteSpace: 'nowrap' }}>
                      {wo.id}
                    </td>
                    <td style={{ fontWeight: 500 }}>{fr ? wo.titleFr : wo.titleEn}</td>
                    <td style={{ color: '#475569', whiteSpace: 'nowrap' }}>{fr ? wo.pillarFr : wo.pillarEn}</td>
                    <td style={{ color: '#475569', whiteSpace: 'nowrap' }}>{wo.site}</td>
                    <td style={{ color: '#334155', whiteSpace: 'nowrap' }}>{wo.technician}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span
                        className="wo-badge"
                        style={{
                          background:
                            wo.status === 'IN_PROGRESS'
                              ? '#EFF6FF'
                              : wo.status === 'PENDING_DISPATCH'
                                ? '#FFFBEB'
                                : wo.status === 'VERIFICATION'
                                  ? '#FAF5FF'
                                  : '#ECFDF5',
                          color:
                            wo.status === 'IN_PROGRESS'
                              ? '#1D4ED8'
                              : wo.status === 'PENDING_DISPATCH'
                                ? '#B45309'
                                : wo.status === 'VERIFICATION'
                                  ? '#7E22CE'
                                  : '#047857',
                        }}
                      >
                        {wo.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td style={{ color: '#64748B', whiteSpace: 'nowrap' }}>{wo.slaTarget}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
