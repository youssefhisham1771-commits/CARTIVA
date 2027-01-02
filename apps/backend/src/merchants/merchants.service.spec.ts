import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UserScopedPrismaService } from '../tenancy/services/user-scoped-prisma.service';
import { CreateMerchantDto } from './dto/create-merchant.dto';
import { MerchantsService } from './merchants.service';

describe('MerchantsService', () => {
  const userId = 'user-1';
  const dto: CreateMerchantDto = {
    businessName: 'Example Trading',
    countryCode: 'EG',
    storeName: 'Example Store',
    storeSlug: 'example-store',
  };
  const prisma: any = {
    merchant: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };
  const userPrisma = {
    run: jest.fn(async (_userId: string, operation: (tx: any) => Promise<unknown>) => operation(prisma)),
  };
  let service: MerchantsService;

  beforeEach(() => {
    jest.clearAllMocks();
    userPrisma.run.mockImplementation(async (_userId, operation) => operation(prisma));
    service = new MerchantsService(userPrisma as unknown as UserScopedPrismaService);
  });

  it('creates a merchant, first store, and active owner memberships in one nested write', async () => {
    const created = {
      id: 'merchant-1',
      businessName: dto.businessName,
      stores: [{ id: 'store-1', slug: dto.storeSlug }],
    };
    prisma.merchant.create.mockResolvedValue(created);

    await expect(service.createForUser(userId, dto)).resolves.toEqual(created);

    const args = prisma.merchant.create.mock.calls[0][0];
    expect(args.data.owner.connect).toEqual({ id: userId });
    expect(args.data.memberships.create).toEqual({
      user: { connect: { id: userId } },
      role: 'OWNER',
      status: 'ACTIVE',
    });
    expect(args.data.stores.create).toEqual(expect.objectContaining({
      name: dto.storeName,
      slug: dto.storeSlug,
      defaultLocale: 'en',
      defaultCurrency: 'USD',
      timezone: 'UTC',
      memberships: {
        create: {
          user: { connect: { id: userId } },
          role: 'OWNER',
          status: 'ACTIVE',
        },
      },
    }));
  });

  it('maps a duplicate store slug to a conflict response', async () => {
    const duplicate = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );
    prisma.merchant.create.mockRejectedValue(duplicate);

    await expect(service.createForUser(userId, dto))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('lists only merchants with an active membership for the requesting user', async () => {
    prisma.merchant.findMany.mockResolvedValue([]);

    await expect(service.listForUser(userId)).resolves.toEqual([]);

    const args = prisma.merchant.findMany.mock.calls[0][0];
    expect(args.where.memberships.some).toEqual({
      userId,
      status: 'ACTIVE',
    });
    expect(args.include.stores.where.memberships.some).toEqual({
      userId,
      status: 'ACTIVE',
    });
  });
});
