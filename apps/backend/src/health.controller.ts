import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.module';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async getHealth() {
    let database = 'ok';
    let redis = 'ok';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'unavailable';
    }

    if (!(await this.redis.ping())) {
      redis = 'unavailable';
    }

    const healthy = database === 'ok' && redis === 'ok';

    const result = {
      status: healthy ? 'ok' : 'error',
      service: 'CARTIVA API',
      version: '0.1.0',
      checks: {
        database,
        redis,
      },
    };

    if (!healthy) {
      throw new ServiceUnavailableException(result);
    }

    return result;
  }
}