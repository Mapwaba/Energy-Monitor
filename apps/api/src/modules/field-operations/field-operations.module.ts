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
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  incidents,
  outages,
  tasks,
  technicianTimeEntries,
  verificationRecords,
  workOrders,
  workSchedules,
} from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  JwtAuthGuard,
  RbacGuard,
  RequirePermissions,
  type AuthenticatedRequest,
} from '../../common/security/auth.guard';

const CreateWorkOrderSchema = z.object({
  businessPillarId: z.string().uuid(),
  siteId: z.string().uuid().optional(),
  referenceCode: z.string().min(2).max(64),
  title: z.string().min(2).max(255),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
});

@Controller('api/v1/operations')
@UseGuards(JwtAuthGuard, RbacGuard)
export class FieldOperationsController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Get('work-orders')
  @RequirePermissions('ops:read')
  listWorkOrders(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(workOrders)
      .where(
        and(eq(workOrders.organisationId, req.auth!.organisationId), isNull(workOrders.deletedAt)),
      );
  }

  @Post('work-orders')
  @RequirePermissions('ops:write')
  async createWorkOrder(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = CreateWorkOrderSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const [created] = await this.db
      .insert(workOrders)
      .values({
        organisationId: req.auth!.organisationId,
        createdBy: req.auth!.sub,
        ...parsed.data,
      })
      .returning();
    return created;
  }

  @Get('tasks')
  @RequirePermissions('ops:read')
  listTasks(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(tasks)
      .where(eq(tasks.organisationId, req.auth!.organisationId));
  }

  @Get('incidents')
  @RequirePermissions('ops:read')
  listIncidents(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(incidents)
      .where(eq(incidents.organisationId, req.auth!.organisationId));
  }

  @Get('outages')
  @RequirePermissions('ops:read')
  listOutages(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(outages)
      .where(eq(outages.organisationId, req.auth!.organisationId));
  }

  @Get('schedules')
  @RequirePermissions('ops:read')
  listSchedules(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(workSchedules)
      .where(eq(workSchedules.organisationId, req.auth!.organisationId));
  }

  @Post('schedules')
  @RequirePermissions('ops:write')
  async createSchedule(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = z
      .object({
        taskId: z.string().uuid(),
        technicianUserId: z.string().uuid().optional(),
        plannedStartAt: z.string().datetime(),
        plannedEndAt: z.string().datetime(),
      })
      .safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const [created] = await this.db
      .insert(workSchedules)
      .values({
        organisationId: req.auth!.organisationId,
        taskId: parsed.data.taskId,
        technicianUserId: parsed.data.technicianUserId ?? null,
        plannedStartAt: new Date(parsed.data.plannedStartAt),
        plannedEndAt: new Date(parsed.data.plannedEndAt),
      })
      .returning();
    return created;
  }

  @Post('time-entries')
  @RequirePermissions('ops:write')
  async logTimeEntry(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = z
      .object({
        taskId: z.string().uuid(),
        startedAt: z.string().datetime(),
        endedAt: z.string().datetime().optional(),
        durationMinutes: z.number().int().nonnegative().optional(),
        entryType: z.enum(['WORK', 'TRAVEL', 'BREAK']).default('WORK'),
      })
      .safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const [created] = await this.db
      .insert(technicianTimeEntries)
      .values({
        organisationId: req.auth!.organisationId,
        technicianUserId: req.auth!.sub,
        taskId: parsed.data.taskId,
        startedAt: new Date(parsed.data.startedAt),
        endedAt: parsed.data.endedAt ? new Date(parsed.data.endedAt) : null,
        durationMinutes: parsed.data.durationMinutes ?? null,
        entryType: parsed.data.entryType,
      })
      .returning();
    return created;
  }

  @Post('verifications')
  @RequirePermissions('ops:write')
  async recordVerification(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = z
      .object({
        taskId: z.string().uuid(),
        passed: z.boolean(),
        checklistResults: z.record(z.unknown()).default({}),
        signatureStorageKey: z.string().optional(),
      })
      .safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const [created] = await this.db
      .insert(verificationRecords)
      .values({
        organisationId: req.auth!.organisationId,
        verifiedByUserId: req.auth!.sub,
        ...parsed.data,
      })
      .returning();
    return created;
  }
}

@Module({
  controllers: [FieldOperationsController],
})
export class FieldOperationsModule {}
