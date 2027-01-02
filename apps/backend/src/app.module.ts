import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma.module';
import { RedisModule } from './redis.module';
import { MerchantsModule } from './merchants/merchants.module';
import { TenancyModule } from './tenancy/tenancy.module';
import { ProductsModule } from './products/products.module';
import { StaffModule } from './staff/staff.module';

@Module({
  imports: [AuthModule, PrismaModule, RedisModule, MerchantsModule, TenancyModule, ProductsModule, StaffModule],
  controllers: [HealthController],
})
export class AppModule {}
