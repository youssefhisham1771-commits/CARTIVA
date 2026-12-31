import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [AuthModule, PrismaModule, TenancyModule],
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
