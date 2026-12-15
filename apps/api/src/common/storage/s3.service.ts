import { Injectable } from '@nestjs/common';

export interface S3ObjectKeyOptions {
  organisationId: string;
  category: 'imports' | 'verifications' | 'attachments';
  fileName: string;
}

@Injectable()
export class S3StorageService {
  private readonly endpoint = process.env.S3_ENDPOINT ?? 'http://localhost:9000';
  private readonly bucket = process.env.S3_BUCKET ?? 'enegry-monitor-local';

  /** Builds a strict tenant-prefixed S3 object key preventing cross-organisation path traversal. */
  buildTenantObjectKey(opts: S3ObjectKeyOptions): string {
    const safeName = opts.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!safeName || safeName.includes('..')) {
      throw new Error('Invalid file name for object storage.');
    }
    return `organisations/${opts.organisationId}/${opts.category}/${Date.now()}_${safeName}`;
  }

  getObjectUrl(key: string): string {
    return `${this.endpoint.replace(/\/$/, '')}/${this.bucket}/${key}`;
  }
}
