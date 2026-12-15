import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  generateRefreshToken,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from './common/security/password';
import { signAuthToken, verifyAuthToken } from './common/security/jwt';
import { JwtAuthGuard, RbacGuard, type AuthenticatedRequest } from './common/security/auth.guard';
import { HealthController } from './modules/health/health.controller';
import { S3StorageService } from './common/storage/s3.service';

function mockHttpContext(req: AuthenticatedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => (() => {}),
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('Enegry Monitor Backend — Security, RBAC, Tenant & Health Tests', () => {
  it('hashes and verifies passwords with scrypt + timingSafeEqual', () => {
    const hash = hashPassword('KingTech#2026!');
    expect(hash).toContain(':');
    expect(verifyPassword('KingTech#2026!', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('signs and verifies tenant-scoped HS256 JWT tokens and rejects tampering/expiry', () => {
    const token = signAuthToken(
      {
        sub: 'user-1',
        organisationId: 'org-kingtech',
        userType: 'ADMIN',
        permissions: ['cmdb:read', 'cmdb:write'],
      },
      300,
    );
    const decoded = verifyAuthToken(token);
    expect(decoded.sub).toBe('user-1');
    expect(decoded.organisationId).toBe('org-kingtech');

    // Tampered token rejected
    const tampered = `${token.slice(0, -4)}AAAA`;
    expect(() => verifyAuthToken(tampered)).toThrow(/Invalid token signature/);

    // Expired token rejected
    const expired = signAuthToken(
      { sub: 'user-1', organisationId: 'org-kingtech', userType: 'ADMIN', permissions: ['*'] },
      -10,
    );
    expect(() => verifyAuthToken(expired)).toThrow(/Token expired/);
  });

  it('JwtAuthGuard enforces Bearer token and attaches tenant auth context', () => {
    const guard = new JwtAuthGuard();
    expect(() => guard.canActivate(mockHttpContext({ headers: {} }))).toThrow(UnauthorizedException);

    const token = signAuthToken({
      sub: 'tech-1',
      organisationId: 'org-kingtech',
      userType: 'TECHNICIAN',
      permissions: ['ops:read'],
    });
    const req: AuthenticatedRequest = { headers: { authorization: `Bearer ${token}` } };
    expect(guard.canActivate(mockHttpContext(req))).toBe(true);
    expect(req.auth?.organisationId).toBe('org-kingtech');
  });

  it('RbacGuard enforces required permissions server-side and allows wildcard admin', () => {
    const reflector = {
      getAllAndOverride: () => ['cmdb:write'],
    } as unknown as Reflector;
    const rbac = new RbacGuard(reflector);

    const techReq: AuthenticatedRequest = {
      headers: {},
      auth: {
        sub: 'tech-1',
        organisationId: 'org-kingtech',
        userType: 'TECHNICIAN',
        permissions: ['cmdb:read'],
        iat: 0,
        exp: 9999999999,
      },
    };
    expect(() => rbac.canActivate(mockHttpContext(techReq))).toThrow(ForbiddenException);

    const adminReq: AuthenticatedRequest = {
      headers: {},
      auth: { ...techReq.auth!, userType: 'ADMIN', permissions: ['*'] },
    };
    expect(rbac.canActivate(mockHttpContext(adminReq))).toBe(true);
  });

  it('HealthController returns ok status envelope', () => {
    const health = new HealthController().check();
    expect(health.status).toBe('ok');
    expect(health.service).toBe('enegry-monitor-api');
  });

  it('generates high-entropy opaque refresh tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateRefreshToken();
    const t2 = generateRefreshToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(48);
    expect(hashOpaqueToken(t1)).toHaveLength(64);
    expect(hashOpaqueToken(t1)).toBe(hashOpaqueToken(t1));
  });

  it('S3StorageService enforces tenant-prefixed keys and blocks path traversal', () => {
    const s3 = new S3StorageService();
    const key = s3.buildTenantObjectKey({
      organisationId: 'org-kingtech',
      category: 'imports',
      fileName: 'assets_2026.xlsx',
    });
    expect(key.startsWith('organisations/org-kingtech/imports/')).toBe(true);
    expect(() =>
      s3.buildTenantObjectKey({
        organisationId: 'org-kingtech',
        category: 'imports',
        fileName: '../../other-org/secret.xlsx',
      }),
    ).toThrow(/Invalid file name/);
  });

  it('RbacGuard denies cross-domain permissions when only a subset is held', () => {
    const reflector = {
      getAllAndOverride: () => ['cmdb:read', 'cmdb:import'],
    } as unknown as Reflector;
    const rbac = new RbacGuard(reflector);
    const req: AuthenticatedRequest = {
      headers: {},
      auth: {
        sub: 'user-2',
        organisationId: 'org-2',
        userType: 'TECHNICIAN',
        permissions: ['cmdb:read'],
        iat: 0,
        exp: 9999999999,
      },
    };
    expect(() => rbac.canActivate(mockHttpContext(req))).toThrow(ForbiddenException);
  });
});
