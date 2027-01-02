import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma.service';

/**
 * Runs identity/merchant-scoped queries with a transaction-local PostgreSQL
 * user context. The context is derived from the authenticated JWT subject.
 */
@Injectable()
export class UserScopedPrismaService {
  constructor(private readonly prisma: PrismaService) {}

  async run<T>(
    userId: string,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (!userId) {
      throw new BadRequestException('A trusted user context is required');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
      return operation(tx);
    });
  }
}
