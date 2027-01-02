import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

@Module({
  imports: [AuthModule, PrismaModule, TenancyModule],
  controllers: [StaffController],
  providers: [StaffService],
})
export class StaffModule {}
