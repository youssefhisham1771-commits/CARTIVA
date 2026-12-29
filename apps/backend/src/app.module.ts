import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';
import { RedisModule } from './redis.module';

@Module({
  imports: [AuthModule, RedisModule],
  controllers: [HealthController],
  providers: [PrismaService],
})
export class AppModule {}
