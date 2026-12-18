import React, { createContext, useContext, useState } from 'react';

export type WorkOrderStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';
export type WorkOrderPriority = 'URGENT' | 'HIGH' | 'MEDIUM';

export interface DemoWorkOrder {
  id: string;
  reference: string;
  titleFr: string;
  titleEn: string;
  customer: string;
  site: string;
  location: string;
  pillarFr: string;
  pillarEn: string;
  priority: WorkOrderPriority;
  slaTime: string;
  status: WorkOrderStatus;
  checklistDone: number;
  checklistTotal: number;
}

export interface DemoStockItem {
  sku: string;
  nameFr: string;
  nameEn: string;
  batch: string;
  uom: string;
  available: number;
}

export interface DemoStockTx {
  id: string;
  sku: string;
  type: 'ISSUE' | 'RETURN';
  qty: number;
  uom: string;
  at: string;
}

export interface DemoSyncItem {
  id: string;
  ref: string;
  actionFr: string;
  actionEn: string;
  status: 'PENDING' | 'FAILED' | 'CONFLICT';
  detailFr: string;
  detailEn: string;
}

const INITIAL_WOS: DemoWorkOrder[] = [
  {
    id: 'wo-1',
    reference: 'WO-2026-0412',
    titleFr: 'Vérification soudure OTDR — Artère Plateau B2',
    titleEn: 'OTDR splice verification — Plateau Trunk B2',
    customer: 'Sonatel / Orange SN',
    site: 'Node N14 — Plateau',
    location: 'Dakar Plateau (14.6937° N, 17.4441° W)',
    pillarFr: 'Fibre Optique',
    pillarEn: 'Fibre Optics',
    priority: 'URGENT',
    slaTime: '16:00',
    status: 'IN_PROGRESS',
    checklistDone: 2,
    checklistTotal: 4,
  },
  {
    id: 'wo-2',
    reference: 'WO-2026-0413',
    titleFr: 'Réalignement azimut antenne BTS Secteur 2',
    titleEn: 'BTS Sector 2 antenna azimuth realignment',
    customer: 'Free Sénégal',
    site: 'Tower PK-08',
    location: 'Pikine (14.7645° N, 17.3907° W)',
    pillarFr: 'Réseaux BTS',
    pillarEn: 'BTS Networks',
    priority: 'HIGH',
    slaTime: '18:30',
    status: 'ASSIGNED',
    checklistDone: 0,
    checklistTotal: 3,
  },
  {
    id: 'wo-3',
    reference: 'WO-2026-0414',
    titleFr: 'Inspection disjoncteur & huile transformateur HT/BT',
    titleEn: 'HV/LV transformer oil & breaker inspection',
    customer: 'Senelec',
    site: 'Substation RS-03',
    location: 'Rufisque (14.7167° N, 17.2667° W)',
    pillarFr: 'Électricité HT/BT',
    pillarEn: 'Electricity HV/LV',
    priority: 'MEDIUM',
    slaTime: '10:00 +1d',
    status: 'ASSIGNED',
    checklistDone: 0,
    checklistTotal: 5,
  },
  {
    id: 'wo-4',
    reference: 'WO-2026-0416',
    titleFr: 'Mise en service CCTV IP & bascule NVR',
    titleEn: 'IP CCTV & NVR failover commissioning',
    customer: 'Port Autonome Dakar',
    site: 'Depot AD-01',
    location: 'Almadies (14.7456° N, 17.5144° W)',
    pillarFr: 'Sécurité',
    pillarEn: 'Security Systems',
    priority: 'MEDIUM',
    slaTime: 'Completed',
    status: 'COMPLETED',
    checklistDone: 4,
    checklistTotal: 4,
  },
];

const INITIAL_STOCK: DemoStockItem[] = [
  {
    sku: 'SKU-FO-24C',
    nameFr: 'Câble Fibre Optique 24FO Monomode',
    nameEn: '24-Core Single-Mode Fibre Cable',
    batch: 'LOT-2026-08',
    uom: 'm',
    available: 420,
  },
  {
    sku: 'SKU-CONN-SC',
    nameFr: 'Connecteur SC/APC Pré-poli',
    nameEn: 'SC/APC Pre-Polished Connector',
    batch: 'LOT-2026-11',
    uom: 'unit',
    available: 36,
  },
];

const INITIAL_SYNC: DemoSyncItem[] = [
  {
    id: 'sync-1',
    ref: 'WO-2026-0412',
    actionFr: 'Preuve photo coffret optique',
    actionEn: 'Optical cabinet photo evidence',
    status: 'PENDING',
    detailFr: 'En attente de connexion API',
    detailEn: 'Waiting for API connection',
  },
  {
    id: 'sync-2',
    ref: 'WO-2026-0413',
    actionFr: 'Mise à jour statut intervention',
    actionEn: 'Work order status update',
    status: 'CONFLICT',
    detailFr: 'Version serveur plus récente (v2 vs v1 locale) — résolution manuelle requise',
    detailEn: 'Newer server version (v2 vs local v1) — manual resolution required',
  },
  {
    id: 'sync-3',
    ref: 'SKU-FO-24C',
    actionFr: 'Sortie stock 25 m',
    actionEn: 'Stock issue 25 m',
    status: 'FAILED',
    detailFr: 'Hors-ligne : nouvelle tentative requise',
    detailEn: 'Offline: retry required',
  },
];

interface DemoStoreValue {
  workOrders: DemoWorkOrder[];
  stock: DemoStockItem[];
  stockHistory: DemoStockTx[];
  syncItems: DemoSyncItem[];
  recordStockTx: (sku: string, type: 'ISSUE' | 'RETURN', qty: number) => void;
  retrySyncItem: (id: string) => void;
  markConflictReviewed: (id: string) => void;
  completeWorkOrder: (id: string) => void;
}

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [workOrders, setWorkOrders] = useState<DemoWorkOrder[]>(INITIAL_WOS);
  const [stock, setStock] = useState<DemoStockItem[]>(INITIAL_STOCK);
  const [stockHistory, setStockHistory] = useState<DemoStockTx[]>([
    { id: 'tx-0', sku: 'SKU-FO-24C', type: 'ISSUE', qty: 25, uom: 'm', at: '08:45' },
  ]);
  const [syncItems, setSyncItems] = useState<DemoSyncItem[]>(INITIAL_SYNC);

  const recordStockTx = (sku: string, type: 'ISSUE' | 'RETURN', qty: number) => {
    setStock((prev) =>
      prev.map((item) => {
        if (item.sku !== sku) return item;
        const nextAvail = type === 'ISSUE' ? Math.max(0, item.available - qty) : item.available + qty;
        return { ...item, available: nextAvail };
      })
    );
    const target = stock.find((s) => s.sku === sku);
    setStockHistory((prev) => [
      {
        id: `tx-${Date.now()}`,
        sku,
        type,
        qty,
        uom: target?.uom ?? 'unit',
        at: new Date().toTimeString().slice(0, 5),
      },
      ...prev,
    ]);
  };

  const retrySyncItem = (id: string) => {
    setSyncItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'PENDING' } : item))
    );
  };

  const markConflictReviewed = (id: string) => {
    setSyncItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'PENDING',
              detailFr: 'Conflit examiné manuellement (aperçu local)',
              detailEn: 'Conflict manually reviewed (local preview)',
            }
          : item
      )
    );
  };

  const completeWorkOrder = (id: string) => {
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === id ? { ...wo, status: 'COMPLETED', checklistDone: wo.checklistTotal } : wo
      )
    );
  };

  return (
    <DemoStoreContext.Provider
      value={{
        workOrders,
        stock,
        stockHistory,
        syncItems,
        recordStockTx,
        retrySyncItem,
        markConflictReviewed,
        completeWorkOrder,
      }}
    >
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useDemoStore() {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) throw new Error('useDemoStore must be used inside DemoStoreProvider');
  return ctx;
}
