import { Controller, Get, Inject, Module, Req, UseGuards } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { businessPillars, operationalZones, regions, sites } from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  JwtAuthGuard,
  RbacGuard,
  RequirePermissions,
  type AuthenticatedRequest,
} from '../../common/security/auth.guard';

@Controller('api/v1/organisation')
@UseGuards(JwtAuthGuard, RbacGuard)
export class OrganisationController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Get('business-pillars')
  @RequirePermissions('org:read')
  listPillars(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(businessPillars)
      .where(eq(businessPillars.organisationId, req.auth!.organisationId));
  }

  @Get('regions')
  @RequirePermissions('org:read')
  listRegions(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(regions)
      .where(eq(regions.organisationId, req.auth!.organisationId));
  }

  @Get('operational-zones')
  @RequirePermissions('org:read')
  listZones(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(operationalZones)
      .where(eq(operationalZones.organisationId, req.auth!.organisationId));
  }

  @Get('sites')
  @RequirePermissions('org:read')
  listSites(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(sites)
      .where(eq(sites.organisationId, req.auth!.organisationId));
  }
}

@Module({
  controllers: [OrganisationController],
})
export class OrganisationModule {}
