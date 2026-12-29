import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { StoreMembershipGuard } from './guards/store-membership.guard';

@Module({
  imports: [PrismaModule],
  providers: [StoreMembershipGuard],
  exports: [StoreMembershipGuard],
})
export class TenancyModule {}
