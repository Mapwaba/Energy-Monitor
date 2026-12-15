import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { organisations, businessPillars, sites } from './organisation';
import { users, teams } from './identity';
import { configurationItems } from './cmdb';

export const workOrders = pgTable(
  'work_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    businessPillarId: uuid('business_pillar_id')
      .notNull()
      .references(() => businessPillars.id, { onDelete: 'restrict' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'restrict' }),
    referenceCode: varchar('reference_code', { length: 64 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    priority: varchar('priority', { length: 24 }).notNull().default('MEDIUM'), // LOW | MEDIUM | HIGH | CRITICAL
    status: varchar('status', { length: 32 }).notNull().default('DRAFT'), // DRAFT | SCHEDULED | IN_PROGRESS | ON_HOLD | COMPLETED | CANCELLED
    scheduledStartAt: timestamp('scheduled_start_at', { withTimezone: true }),
    scheduledEndAt: timestamp('scheduled_end_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_work_orders_org_ref').on(t.organisationId, t.referenceCode),
    index('idx_work_orders_org_pillar_status').on(t.organisationId, t.businessPillarId, t.status),
  ],
);

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    workOrderId: uuid('work_order_id')
      .notNull()
      .references(() => workOrders.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').references(() => configurationItems.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    status: varchar('status', { length: 32 }).notNull().default('PENDING'), // PENDING | ASSIGNED | IN_PROGRESS | BLOCKED | DONE
    sequenceOrder: integer('sequence_order').notNull().default(1),
    dueAt: timestamp('due_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_tasks_work_order').on(t.workOrderId),
    index('idx_tasks_org_status').on(t.organisationId, t.status),
  ],
);

export const taskAssignments = pgTable(
  'task_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    technicianUserId: uuid('technician_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'restrict' }),
    assignedBy: uuid('assigned_by').references(() => users.id, { onDelete: 'set null' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_task_assignments_task').on(t.taskId),
    index('idx_task_assignments_tech').on(t.technicianUserId),
  ],
);

export const taskActivities = pgTable(
  'task_activities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    activityType: varchar('activity_type', { length: 48 }).notNull(), // COMMENT | STATUS_CHANGE | PHOTO_UPLOAD | CHECKLIST
    notes: text('notes'),
    attachmentStorageKey: text('attachment_storage_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_task_activities_task').on(t.taskId, t.createdAt)],
);

export const workSchedules = pgTable(
  'work_schedules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    technicianUserId: uuid('technician_user_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    plannedStartAt: timestamp('planned_start_at', { withTimezone: true }).notNull(),
    plannedEndAt: timestamp('planned_end_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_work_schedules_tech_start').on(t.technicianUserId, t.plannedStartAt)],
);

export const technicianTimeEntries = pgTable(
  'technician_time_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'restrict' }),
    technicianUserId: uuid('technician_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationMinutes: integer('duration_minutes'),
    entryType: varchar('entry_type', { length: 32 }).notNull().default('WORK'), // WORK | TRAVEL | BREAK
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_time_entries_tech').on(t.technicianUserId, t.startedAt)],
);

export const verificationRecords = pgTable(
  'verification_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'restrict' }),
    verifiedByUserId: uuid('verified_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    passed: boolean('passed').notNull(),
    checklistResults: jsonb('checklist_results').$type<Record<string, unknown>>().default({}),
    signatureStorageKey: text('signature_storage_key'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_verification_records_task').on(t.taskId)],
);

export const incidents = pgTable(
  'incidents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    businessPillarId: uuid('business_pillar_id')
      .notNull()
      .references(() => businessPillars.id, { onDelete: 'restrict' }),
    workOrderId: uuid('work_order_id').references(() => workOrders.id, { onDelete: 'set null' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').references(() => configurationItems.id, { onDelete: 'restrict' }),
    severity: varchar('severity', { length: 24 }).notNull().default('MEDIUM'), // LOW | MEDIUM | HIGH | CRITICAL
    status: varchar('status', { length: 32 }).notNull().default('OPEN'), // OPEN | INVESTIGATING | RESOLVED | CLOSED
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    reportedBy: uuid('reported_by').references(() => users.id, { onDelete: 'set null' }),
    reportedAt: timestamp('reported_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [index('idx_incidents_org_status').on(t.organisationId, t.status)],
);

export const outages = pgTable(
  'outages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    businessPillarId: uuid('business_pillar_id')
      .notNull()
      .references(() => businessPillars.id, { onDelete: 'restrict' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id').references(() => configurationItems.id, { onDelete: 'restrict' }),
    incidentId: uuid('incident_id').references(() => incidents.id, { onDelete: 'set null' }),
    impactSummary: text('impact_summary'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    restoredAt: timestamp('restored_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_outages_org_started').on(t.organisationId, t.startedAt)],
);
