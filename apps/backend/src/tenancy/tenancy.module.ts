import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { StoreScopedPrismaService } from './services/store-scoped-prisma.service';
import { StoreMembershipGuard } from './guards/store-membership.guard';

@Module({
  imports: [PrismaModule],
  providers: [StoreMembershipGuard, StoreScopedPrismaService],
  exports: [StoreMembershipGuard, StoreScopedPrismaService],
})
export class TenancyModule {}
