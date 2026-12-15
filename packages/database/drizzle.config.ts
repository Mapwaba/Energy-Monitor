import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './drizzle',
  extensionsFilters: ['postgis'],
  verbose: true,
  strict: true,
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      'postgresql://enegry_dev:enegry_dev_local_password@localhost:5432/enegry_monitor_dev',
  },
});
