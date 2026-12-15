import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

export const QUEUE_IMPORTS = 'enegry-imports';
export const QUEUE_NOTIFICATIONS = 'enegry-notifications';

@Injectable()
export class JobsService {
  private importQueue?: Queue;
  private notificationQueue?: Queue;

  private getConnection() {
    return {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: Number(process.env.REDIS_PORT ?? 6379),
    };
  }

  async enqueueImportBatch(organisationId: string, batchId: string) {
    this.importQueue ??= new Queue(QUEUE_IMPORTS, { connection: this.getConnection() });
    return this.importQueue.add('process-import-batch', { organisationId, batchId });
  }

  async enqueueNotification(organisationId: string, userId: string, notificationId: string) {
    this.notificationQueue ??= new Queue(QUEUE_NOTIFICATIONS, { connection: this.getConnection() });
    return this.notificationQueue.add('dispatch-notification', {
      organisationId,
      userId,
      notificationId,
    });
  }
}
