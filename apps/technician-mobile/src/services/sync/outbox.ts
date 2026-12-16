/**
 * Offline Outbox abstraction.
 * Preserves technician-created data and audit metadata.
 * Never silently deletes or overwrites conflicting work.
 */

export type OutboxStatus = 'PENDING' | 'IN_FLIGHT' | 'CONFLICT' | 'FAILED' | 'SYNCED';

export interface ConflictMetadata {
  detectedAtIso: string;
  reason: string;
  serverVersion: string | null;
  localVersion: string;
  requiresManualResolution: true;
}

export interface OutboxAction<TPayload = unknown> {
  id: string;
  entityType: 'CHECKLIST' | 'EVIDENCE' | 'STOCK_ACTION' | 'SIGN_OFF';
  entityId: string;
  payload: TPayload;
  status: OutboxStatus;
  retryCount: number;
  createdAtIso: string;
  lastAttemptAtIso: string | null;
  technicianId: string;
  deviceId: string;
  conflict: ConflictMetadata | null;
}

export interface OutboxService {
  enqueue<T>(action: Omit<OutboxAction<T>, 'status' | 'retryCount' | 'lastAttemptAtIso' | 'conflict'>): Promise<OutboxAction<T>>;
  listPending(): Promise<OutboxAction[]>;
  listConflicts(): Promise<OutboxAction[]>;
  markConflict(actionId: string, conflict: ConflictMetadata): Promise<void>;
  markRetryFailed(actionId: string): Promise<void>;
}

export class InMemoryOutboxService implements OutboxService {
  private readonly items = new Map<string, OutboxAction>();

  async enqueue<T>(
    action: Omit<OutboxAction<T>, 'status' | 'retryCount' | 'lastAttemptAtIso' | 'conflict'>
  ): Promise<OutboxAction<T>> {
    const record: OutboxAction<T> = {
      ...action,
      status: 'PENDING',
      retryCount: 0,
      lastAttemptAtIso: null,
      conflict: null,
    };
    this.items.set(record.id, record);
    return record;
  }

  async listPending(): Promise<OutboxAction[]> {
    return Array.from(this.items.values()).filter(
      (item) => item.status === 'PENDING' || item.status === 'FAILED'
    );
  }

  async listConflicts(): Promise<OutboxAction[]> {
    return Array.from(this.items.values()).filter((item) => item.status === 'CONFLICT');
  }

  async markConflict(actionId: string, conflict: ConflictMetadata): Promise<void> {
    const existing = this.items.get(actionId);
    if (!existing) return;
    this.items.set(actionId, {
      ...existing,
      status: 'CONFLICT',
      lastAttemptAtIso: conflict.detectedAtIso,
      conflict,
    });
  }

  async markRetryFailed(actionId: string): Promise<void> {
    const existing = this.items.get(actionId);
    if (!existing) return;
    this.items.set(actionId, {
      ...existing,
      status: 'FAILED',
      retryCount: existing.retryCount + 1,
      lastAttemptAtIso: new Date().toISOString(),
    });
  }
}
