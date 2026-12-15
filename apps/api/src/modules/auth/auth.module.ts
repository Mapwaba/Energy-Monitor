import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Module,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { sessions, users } from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  generateRefreshToken,
  hashOpaqueToken,
  verifyPassword,
} from '../../common/security/password';
import { signAuthToken } from '../../common/security/jwt';
import { JwtAuthGuard, type AuthenticatedRequest } from '../../common/security/auth.guard';

const LoginSchema = z.object({
  organisationId: z.string().uuid(),
  email: z.string().email(),
  password: z.string().min(8),
  deviceId: z.string().uuid().optional(),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(32),
});

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('api/v1/auth')
export class AuthController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Post('login')
  async login(@Body() body: unknown) {
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const [user] = await this.db
      .select()
      .from(users)
      .where(
        and(
          eq(users.organisationId, parsed.data.organisationId),
          eq(users.email, parsed.data.email.toLowerCase()),
          eq(users.isActive, true),
        ),
      );

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const permissions =
      user.userType === 'ADMIN' ? ['*'] : ['cmdb:read', 'ops:read', 'ops:write', 'sync:write'];
    const accessToken = signAuthToken({
      sub: user.id,
      organisationId: user.organisationId,
      userType: user.userType,
      permissions,
    });

    const refreshToken = generateRefreshToken();
    const [session] = await this.db
      .insert(sessions)
      .values({
        organisationId: user.organisationId,
        userId: user.id,
        deviceId: parsed.data.deviceId ?? null,
        refreshTokenHash: hashOpaqueToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      })
      .returning({ id: sessions.id });

    return {
      accessToken,
      refreshToken,
      sessionId: session.id,
      user: {
        id: user.id,
        organisationId: user.organisationId,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        preferredLocale: user.preferredLocale,
        userType: user.userType,
      },
    };
  }

  /** Single-use refresh-token rotation: revokes old session and issues a new token pair atomically. */
  @Post('refresh')
  async refresh(@Body() body: unknown) {
    const parsed = RefreshSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const tokenHash = hashOpaqueToken(parsed.data.refreshToken);
    const now = new Date();

    const [existing] = await this.db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.refreshTokenHash, tokenHash),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, now),
        ),
      );

    if (!existing) {
      throw new UnauthorizedException('Invalid, expired, or revoked refresh token');
    }

    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, existing.userId), eq(users.isActive, true)));
    if (!user) throw new UnauthorizedException('User inactive');

    const newRefreshToken = generateRefreshToken();
    const permissions =
      user.userType === 'ADMIN' ? ['*'] : ['cmdb:read', 'ops:read', 'ops:write', 'sync:write'];
    const accessToken = signAuthToken({
      sub: user.id,
      organisationId: user.organisationId,
      userType: user.userType,
      permissions,
    });

    const [nextSession] = await this.db.transaction(async (tx) => {
      await tx.update(sessions).set({ revokedAt: now }).where(eq(sessions.id, existing.id));
      return tx
        .insert(sessions)
        .values({
          organisationId: user.organisationId,
          userId: user.id,
          deviceId: existing.deviceId,
          refreshTokenHash: hashOpaqueToken(newRefreshToken),
          expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        })
        .returning({ id: sessions.id });
    });

    return { accessToken, refreshToken: newRefreshToken, sessionId: nextSession.id };
  }

  /** Revokes all active sessions for the authenticated user or a specific refresh token. */
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: AuthenticatedRequest, @Body() body?: { refreshToken?: string }) {
    const now = new Date();
    if (body?.refreshToken) {
      await this.db
        .update(sessions)
        .set({ revokedAt: now })
        .where(
          and(
            eq(sessions.userId, req.auth!.sub),
            eq(sessions.organisationId, req.auth!.organisationId),
            eq(sessions.refreshTokenHash, hashOpaqueToken(body.refreshToken)),
          ),
        );
    } else {
      await this.db
        .update(sessions)
        .set({ revokedAt: now })
        .where(
          and(
            eq(sessions.userId, req.auth!.sub),
            eq(sessions.organisationId, req.auth!.organisationId),
            isNull(sessions.revokedAt),
          ),
        );
    }
    return { revoked: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    return { auth: req.auth };
  }
}

@Module({
  controllers: [AuthController],
})
export class AuthModule {}
