import {
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UserScopedPrismaService } from '../tenancy/services/user-scoped-prisma.service';
import { CreateMerchantDto } from './dto/create-merchant.dto';

@Injectable()
export class MerchantsService {
  constructor(private readonly userPrisma: UserScopedPrismaService) {}

  async createForUser(userId: string, dto: CreateMerchantDto) {
    try {
      return await this.userPrisma.run(userId, (tx) =>
        tx.merchant.create({
          data: {
            businessName: dto.businessName,
            countryCode: dto.countryCode,
            owner: {
              connect: { id: userId },
            },
            memberships: {
              create: {
                user: { connect: { id: userId } },
                role: 'OWNER',
                status: 'ACTIVE',
              },
            },
            stores: {
              create: {
                name: dto.storeName,
                slug: dto.storeSlug,
                defaultLocale: dto.defaultLocale ?? 'en',
                defaultCurrency: dto.defaultCurrency ?? 'USD',
                timezone: dto.timezone ?? 'UTC',
                memberships: {
                  create: {
                    user: { connect: { id: userId } },
                    role: 'OWNER',
                    status: 'ACTIVE',
                  },
                },
              },
            },
          },
          include: {
            memberships: {
              where: { userId, status: 'ACTIVE' },
              select: { id: true, role: true, status: true },
            },
            stores: {
              include: {
                memberships: {
                  where: { userId, status: 'ACTIVE' },
                  select: { id: true, role: true, status: true },
                },
              },
            },
          },
        }),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A store with this slug already exists. Choose another store slug.',
        );
      }
      throw error;
    }
  }

  async listForUser(userId: string) {
    return this.userPrisma.run(userId, (tx) =>
      tx.merchant.findMany({
        where: {
          memberships: {
            some: {
              userId,
              status: 'ACTIVE',
            },
          },
        },
        include: {
          memberships: {
            where: { userId, status: 'ACTIVE' },
            select: { id: true, role: true, status: true },
          },
          stores: {
            where: {
              memberships: {
                some: {
                  userId,
                  status: 'ACTIVE',
                },
              },
            },
            include: {
              memberships: {
                where: { userId, status: 'ACTIVE' },
                select: { id: true, role: true, status: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
    );
  }
}
