import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';
import { RedisModule } from './redis.module';

@Module({
  imports: [RedisModule],
  controllers: [HealthController],
  providers: [PrismaService],
})
export class AppModule {}