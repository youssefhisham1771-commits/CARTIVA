import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { AuthenticatedRequest } from '../../auth/guards/jwt-auth.guard';

export interface StoreContext {
  storeId: string;
  merchantId: string;
  membershipId: string;
  role: string;
}

export interface StoreScopedRequest extends AuthenticatedRequest {
  storeContext?: StoreContext;
}

@Injectable()
export class StoreMembershipGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StoreScopedRequest>();
    const rawStoreId = request.headers['x-store-id'];
    const storeId = typeof rawStoreId === 'string' ? rawStoreId.trim() : '';

    if (!storeId) {
      throw new BadRequestException('A valid x-store-id header is required');
    }

    const membership = await this.prisma.storeMembership.findFirst({
      where: {
        storeId,
        userId: request.user.userId,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        storeId: true,
        role: true,
        store: {
          select: {
            merchantId: true,
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this store');
    }

    request.storeContext = {
      storeId: membership.storeId,
      merchantId: membership.store.merchantId,
      membershipId: membership.id,
      role: membership.role,
    };

    return true;
  }
}
