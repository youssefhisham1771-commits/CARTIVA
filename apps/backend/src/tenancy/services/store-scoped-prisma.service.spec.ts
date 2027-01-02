import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma.service';
import { StoreContext } from '../guards/store-membership.guard';
import { StoreScopedPrismaService } from './store-scoped-prisma.service';

describe('StoreScopedPrismaService', () => {
  const tx = {
    $queryRaw: jest.fn(),
  };
  const prisma = {
    $transaction: jest.fn(),
  };
  let service: StoreScopedPrismaService;

  const store: StoreContext = {
    storeId: 'store-123',
    merchantId: 'merchant-123',
    membershipId: 'membership-123',
    role: 'OWNER',
    permissions: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    tx.$queryRaw.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );
    service = new StoreScopedPrismaService(prisma as unknown as PrismaService);
  });

  it('sets a transaction-local store id before running the database operation', async () => {
    const operation = jest.fn().mockResolvedValue({ id: 'product-123' });

    await expect(
      service.run(store, operation as (transaction: Prisma.TransactionClient) => Promise<unknown>),
    ).resolves.toEqual({ id: 'product-123' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw.mock.calls[0][1]).toBe(store.storeId);
    expect(operation).toHaveBeenCalledWith(tx);
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      operation.mock.invocationCallOrder[0],
    );
  });

  it('rejects an empty store id before opening a transaction', async () => {
    await expect(
      service.run({ ...store, storeId: '' }, async () => 'unused'),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('propagates operation errors and lets the transaction roll back', async () => {
    const failure = new Error('database operation failed');

    await expect(service.run(store, async () => {
      throw failure;
    })).rejects.toBe(failure);
  });
});
