import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  uniqueIndex,
  index,
  check,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { organisations, sites } from './organisation';
import { users } from './identity';
import { assetCategories, configurationItems } from './cmdb';

/**
 * Bulk inventory, consumables, batch/lot, and length-based materials catalog.
 * Orthogonal properties (quantity_basis, is_consumable, is_batch_tracked, unit_of_measure)
 * allow fibre-optic cable drums, electrical materials, and civil supplies to combine
 * length/consumable/batch tracking without mutual exclusivity.
 * Individually lifecycle-managed equipment remains strictly in configuration_items.
 */
export const inventoryCatalogItems = pgTable(
  'inventory_catalog_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    categoryId: uuid('category_id'),
    sku: varchar('sku', { length: 80 }).notNull(),
    nameEn: varchar('name_en', { length: 200 }).notNull(),
    nameFr: varchar('name_fr', { length: 200 }).notNull(),
    quantityBasis: varchar('quantity_basis', { length: 24 }).notNull().default('COUNT'), // COUNT | LENGTH | WEIGHT | VOLUME
    unitOfMeasure: varchar('unit_of_measure', { length: 32 }).notNull().default('UNIT'), // UNIT | METER | KILOMETER | BOX | ROLL | DRUM | KILOGRAM | LITER | PACK
    isConsumable: boolean('is_consumable').notNull().default(false),
    isBatchTracked: boolean('is_batch_tracked').notNull().default(false),
    reorderThreshold: integer('reorder_threshold').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_inventory_catalog_org_sku').on(t.organisationId, t.sku),
    uniqueIndex('uq_inventory_catalog_id_org').on(t.id, t.organisationId),
    foreignKey({
      name: 'fk_inv_cat_asset_category_org',
      columns: [t.categoryId, t.organisationId],
      foreignColumns: [assetCategories.id, assetCategories.organisationId],
    }).onDelete('restrict'),
    check(
      'chk_inventory_quantity_basis',
      sql`${t.quantityBasis} IN ('COUNT', 'LENGTH', 'WEIGHT', 'VOLUME')`,
    ),
    check(
      'chk_inventory_unit_of_measure',
      sql`${t.unitOfMeasure} IN ('UNIT', 'METER', 'KILOMETER', 'BOX', 'ROLL', 'DRUM', 'KILOGRAM', 'LITER', 'PACK')`,
    ),
    check(
      'chk_inventory_basis_uom_compatible',
      sql`(
        (${t.quantityBasis} = 'LENGTH' AND ${t.unitOfMeasure} IN ('METER', 'KILOMETER')) OR
        (${t.quantityBasis} = 'WEIGHT' AND ${t.unitOfMeasure} = 'KILOGRAM') OR
        (${t.quantityBasis} = 'VOLUME' AND ${t.unitOfMeasure} = 'LITER') OR
        (${t.quantityBasis} = 'COUNT' AND ${t.unitOfMeasure} IN ('UNIT', 'BOX', 'PACK', 'ROLL', 'DRUM'))
      )`,
    ),
  ],
);

export const warehouses = pgTable(
  'warehouses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    siteId: uuid('site_id'),
    code: varchar('code', { length: 64 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_warehouses_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_warehouses_id_org').on(t.id, t.organisationId),
    foreignKey({
      name: 'fk_warehouse_site_org',
      columns: [t.siteId, t.organisationId],
      foreignColumns: [sites.id, sites.organisationId],
    }).onDelete('restrict'),
  ],
);

export const stockLocations = pgTable(
  'stock_locations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    warehouseId: uuid('warehouse_id').notNull(),
    code: varchar('code', { length: 64 }).notNull(),
    aisle: varchar('aisle', { length: 32 }),
    rack: varchar('rack', { length: 32 }),
    bin: varchar('bin', { length: 32 }),
  },
  (t) => [
    uniqueIndex('uq_stock_locations_wh_code').on(t.warehouseId, t.code),
    uniqueIndex('uq_stock_locations_id_org').on(t.id, t.organisationId),
    foreignKey({
      name: 'fk_stock_loc_wh_org',
      columns: [t.warehouseId, t.organisationId],
      foreignColumns: [warehouses.id, warehouses.organisationId],
    }).onDelete('restrict'),
  ],
);

export const stockBatches = pgTable(
  'stock_batches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    catalogItemId: uuid('catalog_item_id').notNull(),
    stockLocationId: uuid('stock_location_id').notNull(),
    batchNumber: varchar('batch_number', { length: 80 }).notNull(),
    quantityOnHand: numeric('quantity_on_hand', { precision: 14, scale: 3 }).notNull().default('0'),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_stock_batches_loc_batch').on(t.stockLocationId, t.catalogItemId, t.batchNumber),
    uniqueIndex('uq_stock_batches_id_org').on(t.id, t.organisationId),
    foreignKey({
      name: 'fk_stock_batch_catalog_org',
      columns: [t.catalogItemId, t.organisationId],
      foreignColumns: [inventoryCatalogItems.id, inventoryCatalogItems.organisationId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_stock_batch_loc_org',
      columns: [t.stockLocationId, t.organisationId],
      foreignColumns: [stockLocations.id, stockLocations.organisationId],
    }).onDelete('restrict'),
  ],
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    stockBatchId: uuid('stock_batch_id').notNull(),
    movementType: varchar('movement_type', { length: 32 }).notNull(), // INBOUND | OUTBOUND | TRANSFER | ADJUSTMENT | RETURN
    quantityDelta: numeric('quantity_delta', { precision: 14, scale: 3 }).notNull(),
    referenceType: varchar('reference_type', { length: 64 }),
    referenceId: uuid('reference_id'),
    performedBy: uuid('performed_by').references(() => users.id, { onDelete: 'set null' }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_stock_movements_batch').on(t.stockBatchId, t.createdAt),
    foreignKey({
      name: 'fk_stock_mv_batch_org',
      columns: [t.stockBatchId, t.organisationId],
      foreignColumns: [stockBatches.id, stockBatches.organisationId],
    }).onDelete('restrict'),
  ],
);

export const equipmentIssues = pgTable(
  'equipment_issues',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').notNull(),
    issuedToUserId: uuid('issued_to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    issuedByUserId: uuid('issued_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
    expectedReturnAt: timestamp('expected_return_at', { withTimezone: true }),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    conditionOnIssue: varchar('condition_on_issue', { length: 40 }).notNull().default('GOOD'),
    conditionOnReturn: varchar('condition_on_return', { length: 40 }),
  },
  (t) => [
    index('idx_equipment_issues_ci').on(t.ciId),
    index('idx_equipment_issues_user').on(t.issuedToUserId),
    foreignKey({
      name: 'fk_eq_issue_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
  ],
);

export const consumablesUsage = pgTable(
  'consumables_usage',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    catalogItemId: uuid('catalog_item_id').notNull(),
    stockBatchId: uuid('stock_batch_id'),
    usedByUserId: uuid('used_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    taskId: uuid('task_id'),
    quantityUsed: numeric('quantity_used', { precision: 14, scale: 3 }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_consumables_usage_org').on(t.organisationId, t.usedAt),
    foreignKey({
      name: 'fk_cons_usage_catalog_org',
      columns: [t.catalogItemId, t.organisationId],
      foreignColumns: [inventoryCatalogItems.id, inventoryCatalogItems.organisationId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_cons_usage_batch_org',
      columns: [t.stockBatchId, t.organisationId],
      foreignColumns: [stockBatches.id, stockBatches.organisationId],
    }).onDelete('restrict'),
  ],
);

/**
 * Explicit, persisted SKU-level mapping table for ambiguous legacy inventory units (e.g., DRUM / ROLL).
 * Preserves original legacy tracking_mode and unit_of_measure for full audit traceability.
 * Migration 0002 aborts if any ambiguous SKU lacks an approved row here.
 */
export const inventoryUomMigrationMappings = pgTable(
  'inventory_uom_migration_mappings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    sku: varchar('sku', { length: 80 }).notNull(),
    legacyTrackingMode: varchar('legacy_tracking_mode', { length: 24 }),
    legacyUnitOfMeasure: varchar('legacy_unit_of_measure', { length: 32 }).notNull(),
    targetQuantityBasis: varchar('target_quantity_basis', { length: 24 }).notNull(),
    targetUnitOfMeasure: varchar('target_unit_of_measure', { length: 32 }).notNull(),
    approvedBy: varchar('approved_by', { length: 150 }).notNull(),
    approvedAt: timestamp('approved_at', { withTimezone: true }).notNull().defaultNow(),
    notes: text('notes'),
  },
  (t) => [
    uniqueIndex('uq_inv_uom_mapping_org_sku').on(t.organisationId, t.sku),
    check(
      'chk_inv_uom_mapping_compatible',
      sql`(
        (${t.targetQuantityBasis} = 'LENGTH' AND ${t.targetUnitOfMeasure} IN ('METER', 'KILOMETER')) OR
        (${t.targetQuantityBasis} = 'WEIGHT' AND ${t.targetUnitOfMeasure} = 'KILOGRAM') OR
        (${t.targetQuantityBasis} = 'VOLUME' AND ${t.targetUnitOfMeasure} = 'LITER') OR
        (${t.targetQuantityBasis} = 'COUNT' AND ${t.targetUnitOfMeasure} IN ('UNIT', 'BOX', 'PACK', 'ROLL', 'DRUM'))
      )`,
    ),
  ],
);
