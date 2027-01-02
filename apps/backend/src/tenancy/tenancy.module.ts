import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { StoreScopedPrismaService } from './services/store-scoped-prisma.service';
import { UserScopedPrismaService } from './services/user-scoped-prisma.service';
import { StoreMembershipGuard } from './guards/store-membership.guard';
import { StorePermissionsGuard } from './guards/store-permissions.guard';

@Module({
  imports: [PrismaModule],
  providers: [
    StoreMembershipGuard,
    StorePermissionsGuard,
    StoreScopedPrismaService,
    UserScopedPrismaService,
  ],
  exports: [
    StoreMembershipGuard,
    StorePermissionsGuard,
    StoreScopedPrismaService,
    UserScopedPrismaService,
  ],
})
export class TenancyModule {}
