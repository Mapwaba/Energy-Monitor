import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Module,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { auditEvents, notifications, syncOperations } from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  JwtAuthGuard,
  RbacGuard,
  RequirePermissions,
  type AuthenticatedRequest,
} from '../../common/security/auth.guard';

const PushSyncOpSchema = z.object({
  deviceId: z.string().uuid(),
  clientOperationId: z.string().uuid(),
  entityType: z.string().min(1).max(80),
  entityId: z.string().uuid(),
  operationType: z.enum(['CREATE', 'UPDATE', 'DELETE']),
  payload: z.record(z.unknown()),
  clientTimestamp: z.string().datetime(),
});

@Controller('api/v1/sync')
@UseGuards(JwtAuthGuard, RbacGuard)
export class SyncController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Post('push')
  @RequirePermissions('sync:write')
  async pushOperation(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = PushSyncOpSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const [op] = await this.db
      .insert(syncOperations)
      .values({
        organisationId: req.auth!.organisationId,
        deviceId: parsed.data.deviceId,
        clientOperationId: parsed.data.clientOperationId,
        entityType: parsed.data.entityType,
        entityId: parsed.data.entityId,
        operationType: parsed.data.operationType,
        payload: parsed.data.payload,
        clientTimestamp: new Date(parsed.data.clientTimestamp),
      })
      .onConflictDoNothing({ target: syncOperations.clientOperationId })
      .returning();

    return { accepted: true, deduplicated: !op, operation: op ?? null };
  }

  @Get('audit-events')
  @RequirePermissions('audit:read')
  listAuditEvents(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.organisationId, req.auth!.organisationId));
  }

  @Get('notifications')
  @RequirePermissions('notifications:read')
  listNotifications(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.auth!.sub));
  }
}

@Module({
  controllers: [SyncController],
})
export class SyncModule {}
