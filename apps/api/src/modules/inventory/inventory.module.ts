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
import {
  equipmentIssues,
  inventoryCatalogItems,
  stockMovements,
  warehouses,
} from '@enegry-monitor/database';
import { DATABASE_TOKEN, type DatabaseClient } from '../../common/database/database.module';
import {
  JwtAuthGuard,
  RbacGuard,
  RequirePermissions,
  type AuthenticatedRequest,
} from '../../common/security/auth.guard';

const StockMovementSchema = z.object({
  stockBatchId: z.string().uuid(),
  movementType: z.enum(['INBOUND', 'OUTBOUND', 'TRANSFER', 'ADJUSTMENT', 'RETURN']),
  quantityDelta: z.string().regex(/^-?\d+(\.\d{1,3})?$/),
  notes: z.string().optional(),
});

@Controller('api/v1/inventory')
@UseGuards(JwtAuthGuard, RbacGuard)
export class InventoryController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DatabaseClient) {}

  @Get('catalog')
  @RequirePermissions('inventory:read')
  listCatalog(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(inventoryCatalogItems)
      .where(eq(inventoryCatalogItems.organisationId, req.auth!.organisationId));
  }

  @Get('warehouses')
  @RequirePermissions('inventory:read')
  listWarehouses(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(warehouses)
      .where(eq(warehouses.organisationId, req.auth!.organisationId));
  }

  @Get('equipment-issues')
  @RequirePermissions('inventory:read')
  listEquipmentIssues(@Req() req: AuthenticatedRequest) {
    return this.db
      .select()
      .from(equipmentIssues)
      .where(eq(equipmentIssues.organisationId, req.auth!.organisationId));
  }

  @Post('stock-movements')
  @RequirePermissions('inventory:write')
  async recordMovement(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = StockMovementSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const [created] = await this.db.transaction(async (tx) =>
      tx
        .insert(stockMovements)
        .values({
          organisationId: req.auth!.organisationId,
          performedBy: req.auth!.sub,
          ...parsed.data,
        })
        .returning(),
    );
    return created;
  }
}

@Module({
  controllers: [InventoryController],
})
export class InventoryModule {}
