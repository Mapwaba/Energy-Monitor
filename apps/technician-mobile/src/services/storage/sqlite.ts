/**
 * Local SQLite persistence abstraction for Enegry Monitor Technician Mobile.
 *
 * Schema Versioning & Migration Strategy:
 * - LOCAL_SCHEMA_VERSION tracks the on-device SQLite schema version via `PRAGMA user_version`.
 * - Forward-only, idempotent migrations run inside a single SQLite transaction on app startup.
 * - No external database or Drizzle/PostgreSQL dependency is used on-device.
 */

export const LOCAL_SCHEMA_VERSION = 1;

export interface LocalWorkOrder {
  id: string;
  reference: string;
  titleFr: string;
  titleEn: string;
  siteName: string;
  status: 'ASSIGNED' | 'IN_PROGRESS' | 'PENDING_SIGN_OFF' | 'COMPLETED';
  slaTargetIso: string;
  updatedAtIso: string;
}

export interface LocalChecklistResponse {
  id: string;
  workOrderId: string;
  stepKey: string;
  completed: boolean;
  notes: string | null;
  recordedAtIso: string;
}

export interface LocalEvidenceMetadata {
  id: string;
  workOrderId: string;
  localFileUri: string;
  capturedAtIso: string;
  latitude: number | null;
  longitude: number | null;
  uploadStatus: 'LOCAL_ONLY' | 'QUEUED' | 'UPLOADED';
}

export interface LocalStockAction {
  id: string;
  workOrderId: string;
  sku: string;
  batchCode: string | null;
  quantity: number;
  unitOfMeasure: string;
  recordedAtIso: string;
}

export interface LocalSyncRecord {
  id: string;
  entityType: 'WORK_ORDER' | 'CHECKLIST' | 'EVIDENCE' | 'STOCK_ACTION' | 'SIGN_OFF';
  entityId: string;
  syncedAtIso: string | null;
  status: 'PENDING' | 'CONFLICT' | 'SYNCED';
}

export interface SqliteDatabase {
  getSchemaVersion(): Promise<number>;
  migrate(targetVersion: number): Promise<void>;
  execute(sql: string, params?: readonly unknown[]): Promise<void>;
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<T[]>;
}
