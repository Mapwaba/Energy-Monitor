import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Module,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { assetCoordinates, geofences, geographicLocations } from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  JwtAuthGuard,
  RbacGuard,
  RequirePermissions,
  type AuthenticatedRequest,
} from '../../common/security/auth.guard';

@Controller('api/v1/gis')
@UseGuards(JwtAuthGuard, RbacGuard)
export class GisController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Get('locations')
  @RequirePermissions('gis:read')
  listLocations(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(geographicLocations)
      .where(eq(geographicLocations.organisationId, req.auth!.organisationId));
  }

  @Get('geofences')
  @RequirePermissions('gis:read')
  listGeofences(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(geofences)
      .where(eq(geofences.organisationId, req.auth!.organisationId));
  }

  @Get('asset-coordinates')
  @RequirePermissions('gis:read')
  listAssetCoordinates(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(assetCoordinates)
      .where(eq(assetCoordinates.organisationId, req.auth!.organisationId));
  }

  /** Parameterized PostGIS ST_DWithin radius query (WGS 84 / SRID 4326). */
  @Get('assets/nearby')
  @RequirePermissions('gis:read')
  findNearbyAssets(
    @Req() req: AuthenticatedRequest,
    @Query('lat') latStr?: string,
    @Query('lng') lngStr?: string,
    @Query('radiusMeters') radiusStr?: string,
  ) {
    const lat = Number(latStr);
    const lng = Number(lngStr);
    const radius = Number(radiusStr ?? 500);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radius) || radius <= 0) {
      throw new BadRequestException('Valid numeric lat, lng, and positive radiusMeters are required.');
    }
    return this.db
      .select()
      .from(assetCoordinates)
      .where(
        and(
          eq(assetCoordinates.organisationId, req.auth!.organisationId),
          sql`ST_DWithin(${assetCoordinates.geom}::geography, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radius})`,
        ),
      );
  }

  /** Parameterized PostGIS ST_Contains geofence lookup. */
  @Get('geofences/contains')
  @RequirePermissions('gis:read')
  findContainingGeofences(
    @Req() req: AuthenticatedRequest,
    @Query('lat') latStr?: string,
    @Query('lng') lngStr?: string,
  ) {
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new BadRequestException('Valid numeric lat and lng are required.');
    }
    return this.db
      .select()
      .from(geofences)
      .where(
        and(
          eq(geofences.organisationId, req.auth!.organisationId),
          sql`ST_Contains(${geofences.boundary}, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326))`,
        ),
      );
  }
}

@Module({
  controllers: [GisController],
})
export class GisModule {}
