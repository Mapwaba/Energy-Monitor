import {
  pgTable,
  uuid,
  varchar,
  numeric,
  timestamp,
  boolean,
  index,
  customType,
} from 'drizzle-orm/pg-core';
import { organisations, sites } from './organisation';
import { users, devices } from './identity';
import { configurationItems } from './cmdb';

/** PostGIS Point (WGS 84 / SRID 4326) */
export const geometryPoint = customType<{ data: string }>({
  dataType() {
    return 'geometry(Point, 4326)';
  },
});

/** PostGIS Polygon (WGS 84 / SRID 4326) */
export const geometryPolygon = customType<{ data: string }>({
  dataType() {
    return 'geometry(Polygon, 4326)';
  },
});

export const geographicLocations = pgTable(
  'geographic_locations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'cascade' }),
    label: varchar('label', { length: 200 }),
    latitude: numeric('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: numeric('longitude', { precision: 10, scale: 7 }).notNull(),
    altitudeMeters: numeric('altitude_meters', { precision: 8, scale: 2 }),
    geom: geometryPoint('geom').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_geographic_locations_geom').using('gist', t.geom)],
);

export const geofences = pgTable(
  'geofences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 150 }).notNull(),
    boundary: geometryPolygon('boundary').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_geofences_boundary').using('gist', t.boundary)],
);

export const assetCoordinates = pgTable(
  'asset_coordinates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    ciId: uuid('ci_id')
      .notNull()
      .references(() => configurationItems.id, { onDelete: 'cascade' }),
    latitude: numeric('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: numeric('longitude', { precision: 10, scale: 7 }).notNull(),
    accuracyMeters: numeric('accuracy_meters', { precision: 8, scale: 2 }),
    geom: geometryPoint('geom').notNull(),
    recordedBy: uuid('recorded_by').references(() => users.id, { onDelete: 'set null' }),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_asset_coordinates_ci').on(t.ciId),
    index('idx_asset_coordinates_geom').using('gist', t.geom),
  ],
);

export const gpsEvents = pgTable(
  'gps_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    deviceId: uuid('device_id').references(() => devices.id, { onDelete: 'set null' }),
    eventType: varchar('event_type', { length: 48 }).notNull(), // CHECK_IN | CHECK_OUT | GEOFENCE_ENTER | GEOFENCE_EXIT | PING
    latitude: numeric('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: numeric('longitude', { precision: 10, scale: 7 }).notNull(),
    accuracyMeters: numeric('accuracy_meters', { precision: 8, scale: 2 }),
    geom: geometryPoint('geom').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_gps_events_user_time').on(t.userId, t.recordedAt),
    index('idx_gps_events_geom').using('gist', t.geom),
  ],
);

export const technicianLocationHistory = pgTable(
  'technician_location_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id, { onDelete: 'restrict' }),
    technicianUserId: uuid('technician_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    deviceId: uuid('device_id').references(() => devices.id, { onDelete: 'set null' }),
    latitude: numeric('latitude', { precision: 10, scale: 7 }).notNull(),
    longitude: numeric('longitude', { precision: 10, scale: 7 }).notNull(),
    speedMps: numeric('speed_mps', { precision: 6, scale: 2 }),
    geom: geometryPoint('geom').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('idx_tech_location_user_time').on(t.technicianUserId, t.recordedAt),
    index('idx_tech_location_geom').using('gist', t.geom),
  ],
);
