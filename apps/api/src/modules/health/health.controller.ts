import { Controller, Get } from '@nestjs/common';

@Controller('api/v1/health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'enegry-monitor-api',
      timestamp: new Date().toISOString(),
    };
  }
}
