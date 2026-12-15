import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  assetCategories,
  businessPillars,
  configurationItems,
  validateImportBatch,
  type ImportRowInput,
} from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  JwtAuthGuard,
  RbacGuard,
  RequirePermissions,
  type AuthenticatedRequest,
} from '../../common/security/auth.guard';

const CreateCiSchema = z.object({
  assetDomain: z.enum(['IT_EQUIPMENT', 'OPERATIONAL_ASSET']),
  name: z.string().min(1).max(255),
  categoryId: z.string().uuid(),
  subcategoryId: z.string().uuid(),
  ciClassId: z.string().uuid(),
  businessPillarId: z.string().uuid().nullable().optional(),
  siteId: z.string().uuid().nullable().optional(),
  externalId: z.string().max(128).nullable().optional(),
  supplierCode: z.string().max(128).nullable().optional(),
  serialNumber: z.string().max(128).nullable().optional(),
  legacyReference: z.string().max(128).nullable().optional(),
  manufacturer: z.string().max(150).nullable().optional(),
  model: z.string().max(150).nullable().optional(),
});

@Controller('api/v1/cmdb')
@UseGuards(JwtAuthGuard, RbacGuard)
export class CmdbController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Get('configuration-items')
  @RequirePermissions('cmdb:read')
  listConfigurationItems(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(configurationItems)
      .where(
        and(
          eq(configurationItems.organisationId, req.auth!.organisationId),
          isNull(configurationItems.deletedAt),
        ),
      );
  }

  @Post('configuration-items')
  @RequirePermissions('cmdb:write')
  async createConfigurationItem(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = CreateCiSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    if (parsed.data.assetDomain === 'OPERATIONAL_ASSET' && !parsed.data.businessPillarId) {
      throw new BadRequestException('Operational assets require a businessPillarId.');
    }

    // ciReference is intentionally omitted — database trigger allocates 11-digit reference
    const [created] = await this.db
      .insert(configurationItems)
      .values({
        organisationId: req.auth!.organisationId,
        createdBy: req.auth!.sub,
        ...parsed.data,
      })
      .returning();

    return created;
  }

  /** Soft-delete / retire a CI (hard delete is forbidden at DB level to preserve reference non-reuse). */
  @Delete('configuration-items/:id')
  @RequirePermissions('cmdb:write')
  async retireConfigurationItem(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const [updated] = await this.db
      .update(configurationItems)
      .set({ status: 'RETIRED', deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(configurationItems.id, id),
          eq(configurationItems.organisationId, req.auth!.organisationId),
          isNull(configurationItems.deletedAt),
        ),
      )
      .returning();

    if (!updated) throw new NotFoundException('Configuration Item not found');
    return updated;
  }

  @Post('imports/validate')
  @RequirePermissions('cmdb:import')
  async validateImport(@Req() req: AuthenticatedRequest, @Body() body: { rows?: ImportRowInput[] }) {
    if (!Array.isArray(body?.rows)) {
      throw new BadRequestException('rows array is required');
    }
    const orgId = req.auth!.organisationId;
    const [cats, pillars, existing] = await Promise.all([
      this.db.select().from(assetCategories).where(eq(assetCategories.organisationId, orgId)),
      this.db.select().from(businessPillars).where(eq(businessPillars.organisationId, orgId)),
      this.db
        .select({
          serialNumber: configurationItems.serialNumber,
          externalId: configurationItems.externalId,
          legacyReference: configurationItems.legacyReference,
        })
        .from(configurationItems)
        .where(eq(configurationItems.organisationId, orgId)),
    ]);

    return validateImportBatch(body.rows, {
      validCategoryCodes: new Set(cats.map((c) => c.code)),
      categoryDomains: new Map(
        cats.map((c) => [c.code, c.assetDomain as 'IT_EQUIPMENT' | 'OPERATIONAL_ASSET']),
      ),
      validPillarCodes: new Set(pillars.map((p) => p.code)),
      existingSerialNumbers: new Set(existing.map((e) => e.serialNumber).filter(Boolean) as string[]),
      existingExternalIds: new Set(existing.map((e) => e.externalId).filter(Boolean) as string[]),
      existingLegacyReferences: new Set(
        existing.map((e) => e.legacyReference).filter(Boolean) as string[],
      ),
    });
  }
}

@Module({
  controllers: [CmdbController],
})
export class CmdbModule {}
