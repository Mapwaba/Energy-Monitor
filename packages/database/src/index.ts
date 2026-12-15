import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema/index';

export * from './schema/index';
export * from './import-validator';

export function createDb(connectionString?: string) {
  const pool = new Pool({
    connectionString:
      connectionString ??
      process.env.DATABASE_URL ??
      'postgresql://enegry_dev:enegry_dev_local_password@localhost:5432/enegry_monitor_dev',
  });
  return { db: drizzle(pool, { schema }), pool };
}
