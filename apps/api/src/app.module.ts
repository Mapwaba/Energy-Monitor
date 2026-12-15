import { Module } from '@nestjs/common';
import { DatabaseModule } from './common/database/database.module';
import { HealthController } from './modules/health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { OrganisationModule } from './modules/organisation/organisation.module';
import { CmdbModule } from './modules/cmdb/cmdb.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { FieldOperationsModule } from './modules/field-operations/field-operations.module';
import { GisModule } from './modules/gis/gis.module';
import { SyncModule } from './modules/sync/sync.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    OrganisationModule,
    CmdbModule,
    InventoryModule,
    FieldOperationsModule,
    GisModule,
    SyncModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
