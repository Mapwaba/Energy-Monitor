import { Global, Module } from '@nestjs/common';
import { createDb } from '@enegry-monitor/database';

export const DATABASE_TOKEN = Symbol('ENEGRY_DATABASE');
export type DatabaseClient = ReturnType<typeof createDb>['db'];

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_TOKEN,
      useFactory: () => createDb().db,
    },
  ],
  exports: [DATABASE_TOKEN],
})
export class DatabaseModule {}
