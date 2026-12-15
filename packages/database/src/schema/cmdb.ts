import { sql } from 'drizzle-orm';
import {
  pgTable,
  pgSequence,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  date,
  jsonb,
  uniqueIndex,
  index,
  check,
  primaryKey,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { organisations, businessPillars, sites } from './organisation';
import { users, teams } from './identity';

/**
 * Mandatory database-controlled, NON-CYCLING sequence for 11-digit opaque CI references.
 * Preserves leading zeros via lpad(..., 11, '0'). Never reused; never encodes category or pillar.
 */
export const ciReferenceSeq = pgSequence('ci_reference_seq', {
  startWith: 1,
  increment: 1,
  minValue: 1,
  maxValue: 99999999999,
  cycle: false,
  cache: 1,
});

export const assetCategories = pgTable(
  'asset_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    code: varchar('code', { length: 64 }).notNull(),
    assetDomain: varchar('asset_domain', { length: 32 }).notNull().default('OPERATIONAL_ASSET'), // IT_EQUIPMENT | OPERATIONAL_ASSET
    nameEn: varchar('name_en', { length: 150 }).notNull(),
    nameFr: varchar('name_fr', { length: 150 }).notNull(),
    descriptionEn: text('description_en'),
    descriptionFr: text('description_fr'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_asset_categories_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_asset_categories_id_org').on(t.id, t.organisationId),
    uniqueIndex('uq_asset_categories_id_org_domain').on(t.id, t.organisationId, t.assetDomain),
    check(
      'chk_asset_categories_domain',
      sql`${t.assetDomain} IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET')`,
    ),
  ],
);

export const assetSubcategories = pgTable(
  'asset_subcategories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    categoryId: uuid('category_id').notNull(),
    code: varchar('code', { length: 64 }).notNull(),
    nameEn: varchar('name_en', { length: 150 }).notNull(),
    nameFr: varchar('name_fr', { length: 150 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_asset_subcategories_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_asset_subcategories_id_org').on(t.id, t.organisationId),
    uniqueIndex('uq_asset_subcategories_id_cat_org').on(t.id, t.categoryId, t.organisationId),
    foreignKey({
      name: 'fk_subcat_category_org',
      columns: [t.categoryId, t.organisationId],
      foreignColumns: [assetCategories.id, assetCategories.organisationId],
    }).onDelete('restrict'),
    index('idx_asset_subcategories_category').on(t.categoryId),
  ],
);

export const ciClasses = pgTable(
  'ci_classes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    subcategoryId: uuid('subcategory_id').notNull(),
    defaultBusinessPillarId: uuid('default_business_pillar_id'),
    code: varchar('code', { length: 64 }).notNull(),
    nameEn: varchar('name_en', { length: 150 }).notNull(),
    nameFr: varchar('name_fr', { length: 150 }).notNull(),
    attributeSchema: jsonb('attribute_schema').$type<Record<string, unknown>>().default({}),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_ci_classes_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_ci_classes_id_org').on(t.id, t.organisationId),
    uniqueIndex('uq_ci_classes_id_subcat_org').on(t.id, t.subcategoryId, t.organisationId),
    foreignKey({
      name: 'fk_ci_class_subcat_org',
      columns: [t.subcategoryId, t.organisationId],
      foreignColumns: [assetSubcategories.id, assetSubcategories.organisationId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_ci_class_pillar_org',
      columns: [t.defaultBusinessPillarId, t.organisationId],
      foreignColumns: [businessPillars.id, businessPillars.organisationId],
    }).onDelete('restrict'),
    index('idx_ci_classes_subcategory').on(t.subcategoryId),
  ],
);

/**
 * Individually managed Configuration Items (both IT equipment and operational field assets).
 * Separated from bulk inventory and consumables (which live in inventory_catalog_items / stock_batches).
 */
export const configurationItems = pgTable(
  'configuration_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    /**
     * Globally unique, immutable 11-digit opaque internal reference.
     * Allocated strictly by DB trigger (trg_ci_reference_allocate) from ci_reference_seq.
     * Typed as optional on Drizzle insert via .default(sql`NULL`) so db.insert(configurationItems).values(...)
     * omits ciReference cleanly without casts or placeholders; migration 0002 drops the SQL default.
     */
    ciReference: varchar('ci_reference', { length: 11 })
      .notNull()
      .default(sql`NULL`),
    assetDomain: varchar('asset_domain', { length: 32 }).notNull().default('OPERATIONAL_ASSET'), // IT_EQUIPMENT | OPERATIONAL_ASSET
    name: varchar('name', { length: 255 }).notNull(),
    categoryId: uuid('category_id').notNull(),
    subcategoryId: uuid('subcategory_id').notNull(),
    ciClassId: uuid('ci_class_id').notNull(),
    /**
     * Primary business pillar. Nullable ONLY for corporate IT equipment (asset_domain = 'IT_EQUIPMENT');
     * mandatory for all operational assets via chk_ci_operational_requires_pillar.
     */
    businessPillarId: uuid('business_pillar_id'),
    siteId: uuid('site_id'),
    /** External / third-party identifiers stored strictly separate from internal ci_reference */
    externalId: varchar('external_id', { length: 128 }),
    supplierCode: varchar('supplier_code', { length: 128 }),
    serialNumber: varchar('serial_number', { length: 128 }),
    legacyReference: varchar('legacy_reference', { length: 128 }),
    manufacturer: varchar('manufacturer', { length: 150 }),
    model: varchar('model', { length: 150 }),
    status: varchar('status', { length: 40 }).notNull().default('IN_STOCK'), // IN_STOCK | DEPLOYED | IN_MAINTENANCE | FAULTY | RETIRED
    lifecycleStage: varchar('lifecycle_stage', { length: 40 }).notNull().default('PROCURING'), // PROCURING | ACTIVE | DEPRECATED | DECOMMISSIONED
    purchaseDate: date('purchase_date'),
    warrantyExpiryDate: date('warranty_expiry_date'),
    notes: text('notes'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_configuration_items_ci_reference').on(t.ciReference),
    uniqueIndex('uq_configuration_items_id_org').on(t.id, t.organisationId),
    uniqueIndex('uq_configuration_items_org_serial')
      .on(t.organisationId, t.serialNumber)
      .where(sql`${t.serialNumber} IS NOT NULL`),
    uniqueIndex('uq_configuration_items_org_external_id')
      .on(t.organisationId, t.externalId)
      .where(sql`${t.externalId} IS NOT NULL`),
    uniqueIndex('uq_configuration_items_org_legacy_ref')
      .on(t.organisationId, t.legacyReference)
      .where(sql`${t.legacyReference} IS NOT NULL`),
    foreignKey({
      name: 'fk_ci_category_org_domain',
      columns: [t.categoryId, t.organisationId, t.assetDomain],
      foreignColumns: [
        assetCategories.id,
        assetCategories.organisationId,
        assetCategories.assetDomain,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_ci_subcategory_cat_org',
      columns: [t.subcategoryId, t.categoryId, t.organisationId],
      foreignColumns: [
        assetSubcategories.id,
        assetSubcategories.categoryId,
        assetSubcategories.organisationId,
      ],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_ci_class_subcat_org',
      columns: [t.ciClassId, t.subcategoryId, t.organisationId],
      foreignColumns: [ciClasses.id, ciClasses.subcategoryId, ciClasses.organisationId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_ci_site_org',
      columns: [t.siteId, t.organisationId],
      foreignColumns: [sites.id, sites.organisationId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_ci_primary_pillar_org',
      columns: [t.businessPillarId, t.organisationId],
      foreignColumns: [businessPillars.id, businessPillars.organisationId],
    }).onDelete('restrict'),
    check('chk_ci_reference_format', sql`${t.ciReference} ~ '^[0-9]{11}$'`),
    check(
      'chk_ci_asset_domain',
      sql`${t.assetDomain} IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET')`,
    ),
    check(
      'chk_ci_operational_requires_pillar',
      sql`${t.assetDomain} = 'IT_EQUIPMENT' OR ${t.businessPillarId} IS NOT NULL`,
    ),
    index('idx_ci_org_pillar_status').on(t.organisationId, t.businessPillarId, t.status),
    index('idx_ci_org_domain').on(t.organisationId, t.assetDomain),
    index('idx_ci_category_class').on(t.categoryId, t.ciClassId),
    index('idx_ci_site').on(t.siteId),
  ],
);

export type ConfigurationItemRow = typeof configurationItems.$inferSelect;
/** Insert payload type that omits ciReference (always database-allocated by trg_ci_reference_allocate). */
export type NewConfigurationItem = Omit<typeof configurationItems.$inferInsert, 'ciReference'>;

/**
 * Many-to-many business-pillar associations for CIs that span multiple pillars.
 * Enforces:
 * - Same-organisation boundary via composite FKs to configuration_items and business_pillars.
 * - At most one primary pillar per CI via partial unique index uq_ci_business_pillars_one_primary.
 */
export const ciBusinessPillars = pgTable(
  'ci_business_pillars',
  {
    ciId: uuid('ci_id').notNull(),
    /** Tenant boundary enforced via fk_ci_bp_ci_org and fk_ci_bp_pillar_org (no redundant single-column org FK). */
    organisationId: uuid('organisation_id').notNull(),
    businessPillarId: uuid('business_pillar_id').notNull(),
    isPrimary: boolean('is_primary').notNull().default(false),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.ciId, t.businessPillarId] }),
    uniqueIndex('uq_ci_business_pillars_one_primary')
      .on(t.ciId)
      .where(sql`${t.isPrimary} = true`),
    foreignKey({
      name: 'fk_ci_bp_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'fk_ci_bp_pillar_org',
      columns: [t.businessPillarId, t.organisationId],
      foreignColumns: [businessPillars.id, businessPillars.organisationId],
    }).onDelete('restrict'),
  ],
);

export const ciRelationships = pgTable(
  'ci_relationships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    sourceCiId: uuid('source_ci_id').notNull(),
    targetCiId: uuid('target_ci_id').notNull(),
    relationshipType: varchar('relationship_type', { length: 64 }).notNull(), // CONTAINS | DEPENDS_ON | CONNECTED_TO | POWERED_BY | MOUNTED_ON
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('chk_ci_rel_no_self', sql`${t.sourceCiId} <> ${t.targetCiId}`),
    uniqueIndex('uq_ci_relationships_triple').on(t.sourceCiId, t.targetCiId, t.relationshipType),
    foreignKey({
      name: 'fk_ci_rel_source_org',
      columns: [t.sourceCiId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'fk_ci_rel_target_org',
      columns: [t.targetCiId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
  ],
);

export const ciAttributes = pgTable(
  'ci_attributes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').notNull(),
    attributeKey: varchar('attribute_key', { length: 100 }).notNull(),
    valueType: varchar('value_type', { length: 32 }).notNull().default('STRING'), // STRING | NUMBER | BOOLEAN | DATE | JSON
    valueText: text('value_text'),
    valueJson: jsonb('value_json'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_ci_attributes_ci_key').on(t.ciId, t.attributeKey),
    index('idx_ci_attributes_org_key').on(t.organisationId, t.attributeKey),
    foreignKey({
      name: 'fk_ci_attr_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('cascade'),
  ],
);

export const assetLifecycleEvents = pgTable(
  'asset_lifecycle_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').notNull(),
    fromStage: varchar('from_stage', { length: 40 }),
    toStage: varchar('to_stage', { length: 40 }).notNull(),
    reason: text('reason'),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_asset_lifecycle_ci').on(t.ciId, t.occurredAt),
    foreignKey({
      name: 'fk_asset_lifecycle_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
  ],
);

export const assetAssignments = pgTable(
  'asset_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').notNull(),
    assignedUserId: uuid('assigned_user_id').references(() => users.id, { onDelete: 'restrict' }),
    assignedTeamId: uuid('assigned_team_id').references(() => teams.id, { onDelete: 'restrict' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => [
    index('idx_asset_assignments_ci').on(t.ciId),
    foreignKey({
      name: 'fk_asset_assign_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
  ],
);

export const assetOwnershipRecords = pgTable(
  'asset_ownership_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').notNull(),
    ownershipType: varchar('ownership_type', { length: 40 }).notNull(), // OWNED | LEASED | CLIENT_SUPPLIED
    ownerName: varchar('owner_name', { length: 255 }).notNull(),
    contractReference: varchar('contract_reference', { length: 120 }),
    effectiveFrom: date('effective_from').notNull(),
    effectiveTo: date('effective_to'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_asset_ownership_ci').on(t.ciId),
    foreignKey({
      name: 'fk_asset_owner_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
  ],
);

export const assetHistory = pgTable(
  'asset_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').notNull(),
    changeType: varchar('change_type', { length: 64 }).notNull(),
    beforeSnapshot: jsonb('before_snapshot'),
    afterSnapshot: jsonb('after_snapshot'),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_asset_history_ci').on(t.ciId, t.createdAt),
    foreignKey({
      name: 'fk_asset_hist_ci_org',
      columns: [t.ciId, t.organisationId],
      foreignColumns: [configurationItems.id, configurationItems.organisationId],
    }).onDelete('restrict'),
  ],
);
