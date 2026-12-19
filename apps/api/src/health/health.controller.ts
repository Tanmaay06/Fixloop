import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { loadAppConfig } from '../config/app-config';
import { DatabaseService } from '../database/database.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  private readonly config = loadAppConfig();

  constructor(@Inject(DatabaseService) private readonly dbService: DatabaseService) {}

  @Get()
  @ApiOperation({ summary: 'Service health and minimum supported mobile app version' })
  async getHealth() {
    let database: { ok: boolean; extensions?: string[]; error?: string };
    try {
      database = await this.dbService.checkHealth();
    } catch (err) {
      database = {
        ok: false,
        error: err instanceof Error ? err.message : 'Database unreachable',
      };
    }

    return {
      status: database.ok ? 'ok' : 'degraded',
      minSupportedAppVersion: this.config.minSupportedAppVersion,
      database,
    };
  }
}
