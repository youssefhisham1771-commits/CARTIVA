import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma.service';
import { StoreContext } from '../guards/store-membership.guard';

/**
 * Executes store-owned database work in a transaction carrying a transaction-
 * local PostgreSQL setting consumed by the store RLS policies.
 *
 * Callers must obtain StoreContext from CurrentStore after StoreMembershipGuard.
 */
@Injectable()
export class StoreScopedPrismaService {
  constructor(private readonly prisma: PrismaService) {}

  async run<T>(
    store: StoreContext,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (!store.storeId) {
      throw new BadRequestException('A trusted store context is required');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_store_id', ${store.storeId}, true)`;
      return operation(tx);
    });
  }
}
