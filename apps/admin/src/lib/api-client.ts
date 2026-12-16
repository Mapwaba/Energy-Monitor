/**
 * Production API client wired strictly to existing @enegry-monitor/api contracts.
 * Never imports or falls back silently to mock data.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  organisationId: string;
  userType: string;
  permissions: string[];
  email?: string;
}

export class ApiClient {
  constructor(private readonly getSession: () => AuthSession | null) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const session = this.getSession();
    const headers = new Headers(init.headers);
    headers.set('Content-Type', 'application/json');
    if (session?.accessToken) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API ${res.status}: ${text || res.statusText}`);
    }
    return (await res.json()) as T;
  }

  health() {
    return this.request<{ status: string; service: string }>('/api/v1/health');
  }

  me() {
    return this.request<{ auth: AuthSession }>('/api/v1/auth/me');
  }

  listBusinessPillars() {
    return this.request<unknown[]>('/api/v1/organisation/business-pillars');
  }

  listSites() {
    return this.request<unknown[]>('/api/v1/organisation/sites');
  }

  listConfigurationItems() {
    return this.request<unknown[]>('/api/v1/cmdb/configuration-items');
  }

  listInventoryCatalog() {
    return this.request<unknown[]>('/api/v1/inventory/catalog');
  }

  listWorkOrders() {
    return this.request<unknown[]>('/api/v1/operations/work-orders');
  }

  listSchedules() {
    return this.request<unknown[]>('/api/v1/operations/schedules');
  }

  listIncidents() {
    return this.request<unknown[]>('/api/v1/operations/incidents');
  }

  listGisLocations() {
    return this.request<unknown[]>('/api/v1/gis/locations');
  }

  listAuditEvents() {
    return this.request<unknown[]>('/api/v1/sync/audit-events');
  }
}
