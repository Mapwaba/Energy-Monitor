import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';
import { organisations } from './organisation';
import { users } from './identity';
import { configurationItems } from './cmdb';

export const importBatches = pgTable(
  'import_batches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    uploadedBy: uuid('uploaded_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    fileStorageKey: text('file_storage_key').notNull(),
    fileSha256: varchar('file_sha256', { length: 64 }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('UPLOADED'), // UPLOADED | MAPPED | STAGED | VALIDATED | CONFIRMED | COMMITTED | FAILED | CANCELLED
    totalRows: integer('total_rows').notNull().default(0),
    validRows: integer('valid_rows').notNull().default(0),
    errorRows: integer('error_rows').notNull().default(0),
    duplicateRows: integer('duplicate_rows').notNull().default(0),
    confirmedBy: uuid('confirmed_by').references(() => users.id, { onDelete: 'set null' }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    committedAt: timestamp('committed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_import_batches_org_status').on(t.organisationId, t.status)],
);

export const importColumnMappings = pgTable(
  'import_column_mappings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => importBatches.id, { onDelete: 'cascade' }),
    sourceColumnHeader: varchar('source_column_header', { length: 150 }).notNull(),
    targetField: varchar('target_field', { length: 100 }).notNull(),
    isRequired: boolean('is_required').notNull().default(false),
  },
  (t) => [index('idx_import_column_mappings_batch').on(t.batchId)],
);

export const importStagingRows = pgTable(
  'import_staging_rows',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => importBatches.id, { onDelete: 'cascade' }),
    rowNumber: integer('row_number').notNull(),
    rawData: jsonb('raw_data').$type<Record<string, unknown>>().notNull(),
    normalizedData: jsonb('normalized_data').$type<Record<string, unknown>>(),
    status: varchar('status', { length: 32 }).notNull().default('STAGED'), // STAGED | VALID | INVALID | DUPLICATE | COMMITTED
    createdCiId: uuid('created_ci_id').references(() => configurationItems.id, {
      onDelete: 'set null',
    }),
  },
  (t) => [index('idx_import_staging_rows_batch_row').on(t.batchId, t.rowNumber)],
);

export const importValidationResults = pgTable(
  'import_validation_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    stagingRowId: uuid('staging_row_id')
      .notNull()
      .references(() => importStagingRows.id, { onDelete: 'cascade' }),
    isValid: boolean('is_valid').notNull(),
    isDuplicate: boolean('is_duplicate').notNull().default(false),
    checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_import_validation_row').on(t.stagingRowId)],
);

export const importErrors = pgTable(
  'import_errors',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    stagingRowId: uuid('staging_row_id')
      .notNull()
      .references(() => importStagingRows.id, { onDelete: 'cascade' }),
    fieldName: varchar('field_name', { length: 100 }),
    errorCode: varchar('error_code', { length: 64 }).notNull(), // INVALID_CI_REF | DUPLICATE_CI_REF | CONFLICT_EXISTING_ASSET | UNKNOWN_CATEGORY | UNKNOWN_PILLAR
    messageEn: text('message_en').notNull(),
    messageFr: text('message_fr').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_import_errors_row').on(t.stagingRowId)],
);

export const importHistory = pgTable(
  'import_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => importBatches.id, { onDelete: 'cascade' }),
    eventType: varchar('event_type', { length: 48 }).notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_import_history_batch').on(t.batchId, t.createdAt)],
);
