import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../../auth/guards/jwt-auth.guard';
import { UserScopedPrismaService } from '../services/user-scoped-prisma.service';

export interface StoreContext {
  storeId: string;
  merchantId: string;
  membershipId: string;
  role: string;
  permissions: string[];
}

export interface StoreScopedRequest extends AuthenticatedRequest {
  storeContext?: StoreContext;
}

const ROLE_PERMISSIONS: Record<string, string[]> = {
  OWNER: ['*'],
  ADMIN: [
    'store.manage',
    'products.view',
    'products.manage',
    'orders.view',
    'orders.manage',
    'reports.view',
    'staff.view',
    'staff.manage',
  ],
  MANAGER: [
    'products.view',
    'products.manage',
    'orders.view',
    'orders.manage',
    'reports.view',
  ],
};

const STAFF_PERMISSION_ALLOWLIST = new Set([
  'products.view',
  'products.manage',
  'orders.view',
  'orders.manage',
  'reports.view',
]);

function resolvePermissions(role: string, value: unknown): string[] {
  const normalizedRole = role.toUpperCase();
  const defaults = ROLE_PERMISSIONS[normalizedRole];
  if (defaults) return defaults;

  if (normalizedRole !== 'STAFF' || !Array.isArray(value)) return [];

  return [...new Set(
    value.filter(
      (permission): permission is string =>
        typeof permission === 'string' &&
        STAFF_PERMISSION_ALLOWLIST.has(permission),
    ),
  )];
}

@Injectable()
export class StoreMembershipGuard implements CanActivate {
  constructor(private readonly userPrisma: UserScopedPrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StoreScopedRequest>();
    const rawStoreId = request.headers['x-store-id'];
    const storeId = typeof rawStoreId === 'string' ? rawStoreId.trim() : '';

    if (!storeId) {
      throw new BadRequestException('A valid x-store-id header is required');
    }

    request.storeContext = await this.userPrisma.run(
      request.user.userId,
      async (tx) => {
        const membership = await tx.storeMembership.findFirst({
          where: {
            storeId,
            userId: request.user.userId,
            status: 'ACTIVE',
          },
          select: {
            id: true,
            storeId: true,
            role: true,
            permissions: true,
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

        const merchantMembership = await tx.merchantMembership.findFirst({
          where: {
            merchantId: membership.store.merchantId,
            userId: request.user.userId,
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        if (!merchantMembership) {
          throw new ForbiddenException('You do not have active access to this merchant');
        }

        return {
          storeId: membership.storeId,
          merchantId: membership.store.merchantId,
          membershipId: membership.id,
          role: membership.role,
          permissions: resolvePermissions(membership.role, membership.permissions),
        };
      },
    );

    return true;
  }
}
