import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  foreignKey,
} from 'drizzle-orm/pg-core';

export const organisations = pgTable(
  'organisations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    legalName: varchar('legal_name', { length: 255 }),
    defaultLocale: varchar('default_locale', { length: 5 }).notNull().default('fr'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_organisations_code').on(t.code)],
);

export const businessPillars = pgTable(
  'business_pillars',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    code: varchar('code', { length: 50 }).notNull(),
    nameEn: varchar('name_en', { length: 150 }).notNull(),
    nameFr: varchar('name_fr', { length: 150 }).notNull(),
    descriptionEn: text('description_en'),
    descriptionFr: text('description_fr'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_business_pillars_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_business_pillars_id_org').on(t.id, t.organisationId),
    index('idx_business_pillars_org').on(t.organisationId),
  ],
);

export const regions = pgTable(
  'regions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    code: varchar('code', { length: 50 }).notNull(),
    nameEn: varchar('name_en', { length: 150 }).notNull(),
    nameFr: varchar('name_fr', { length: 150 }).notNull(),
    countryCode: varchar('country_code', { length: 2 }).notNull().default('FR'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_regions_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_regions_id_org').on(t.id, t.organisationId),
  ],
);

export const operationalZones = pgTable(
  'operational_zones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    regionId: uuid('region_id').notNull(),
    code: varchar('code', { length: 50 }).notNull(),
    nameEn: varchar('name_en', { length: 150 }).notNull(),
    nameFr: varchar('name_fr', { length: 150 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_operational_zones_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_operational_zones_id_org').on(t.id, t.organisationId),
    foreignKey({
      name: 'fk_op_zone_region_org',
      columns: [t.regionId, t.organisationId],
      foreignColumns: [regions.id, regions.organisationId],
    }).onDelete('restrict'),
    index('idx_operational_zones_region').on(t.regionId),
  ],
);

export const sites = pgTable(
  'sites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    operationalZoneId: uuid('operational_zone_id'),
    code: varchar('code', { length: 64 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    siteType: varchar('site_type', { length: 64 }).notNull(),
    addressLine1: varchar('address_line_1', { length: 255 }),
    city: varchar('city', { length: 120 }),
    postalCode: varchar('postal_code', { length: 20 }),
    countryCode: varchar('country_code', { length: 2 }).default('FR'),
    isActive: boolean('is_active').notNull().default(true),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_sites_org_code').on(t.organisationId, t.code),
    uniqueIndex('uq_sites_id_org').on(t.id, t.organisationId),
    foreignKey({
      name: 'fk_site_op_zone_org',
      columns: [t.operationalZoneId, t.organisationId],
      foreignColumns: [operationalZones.id, operationalZones.organisationId],
    }).onDelete('restrict'),
    index('idx_sites_zone').on(t.operationalZoneId),
  ],
);
