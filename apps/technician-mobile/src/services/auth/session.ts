/**
 * Secure session storage abstraction.
 *
 * Security boundaries:
 * - Online authentication issues short-lived access + refresh tokens stored in expo-secure-store.
 * - Offline session unlocking (e.g., biometric/PIN) only unlocks an already-authenticated,
 *   non-expired local session and NEVER creates a new authenticated session.
 */

export type SessionLifecycleState =
  | 'UNAUTHENTICATED'
  | 'AUTHENTICATED_ONLINE'
  | 'LOCKED_OFFLINE'
  | 'EXPIRED_REAUTH_REQUIRED';

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresAtIso: string;
  userId: string;
  organisationId: string;
}

export interface SecureSessionStorage {
  saveTokens(tokens: SessionTokens): Promise<void>;
  readTokens(): Promise<SessionTokens | null>;
  clearTokens(): Promise<void>;
  getLifecycleState(nowIso?: string): Promise<SessionLifecycleState>;
}
