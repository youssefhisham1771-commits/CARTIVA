import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import {
  StoreMembershipGuard,
  StoreScopedRequest,
} from './store-membership.guard';

describe('StoreMembershipGuard', () => {
  const prisma = {
    storeMembership: {
      findFirst: jest.fn(),
    },
  };

  let guard: StoreMembershipGuard;

  const createContext = (
    storeId?: string,
  ): { context: ExecutionContext; request: StoreScopedRequest } => {
    const request = {
      headers: storeId === undefined ? {} : { 'x-store-id': storeId },
      user: {
        userId: 'user-123',
        sessionId: 'session-123',
        email: 'merchant@example.com',
      },
    } as StoreScopedRequest;

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    return { context, request };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new StoreMembershipGuard(prisma as unknown as PrismaService);
  });

  it('rejects requests without a store context header', async () => {
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.storeMembership.findFirst).not.toHaveBeenCalled();
  });

  it('rejects users without an active membership in the requested store', async () => {
    prisma.storeMembership.findFirst.mockResolvedValue(null);
    const { context } = createContext('store-other');

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.storeMembership.findFirst).toHaveBeenCalledWith({
      where: {
        storeId: 'store-other',
        userId: 'user-123',
        status: 'ACTIVE',
      },
      select: {
        id: true,
        storeId: true,
        role: true,
        store: { select: { merchantId: true } },
      },
    });
  });

  it('attaches trusted store and merchant context from the membership record', async () => {
    prisma.storeMembership.findFirst.mockResolvedValue({
      id: 'membership-123',
      storeId: 'store-123',
      role: 'OWNER',
      store: { merchantId: 'merchant-123' },
    });
    const { context, request } = createContext('store-123');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.storeContext).toEqual({
      storeId: 'store-123',
      merchantId: 'merchant-123',
      membershipId: 'membership-123',
      role: 'OWNER',
    });
  });

  it('rejects array-valued store headers', async () => {
    const { context, request } = createContext();
    request.headers['x-store-id'] = ['store-123', 'store-456'];

    await expect(guard.canActivate(context)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.storeMembership.findFirst).not.toHaveBeenCalled();
  });
});
