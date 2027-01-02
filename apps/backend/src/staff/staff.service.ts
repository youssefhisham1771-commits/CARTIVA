import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { MembershipStatus, Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { AuthEmailService } from '../auth/email.service';
import { PrismaService } from '../prisma.service';
import { StoreContext } from '../tenancy/guards/store-membership.guard';
import { StoreScopedPrismaService } from '../tenancy/services/store-scoped-prisma.service';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { UpdateMembershipDto } from './dto/update-membership.dto';

const STAFF_PERMISSION_ALLOWLIST = new Set([
  'products.view',
  'products.manage',
  'orders.view',
  'orders.manage',
  'reports.view',
]);
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class StaffService {
  constructor(
    private readonly storePrisma: StoreScopedPrismaService,
    private readonly prisma: PrismaService,
    private readonly emailService: AuthEmailService,
  ) {}

  async listMembers(store: StoreContext) {
    return this.storePrisma.run(store, (tx) =>
      tx.storeMembership.findMany({
        where: { storeId: store.storeId, status: { in: ['ACTIVE', 'SUSPENDED'] } },
        select: {
          id: true,
          role: true,
          permissions: true,
          status: true,
          createdAt: true,
          user: { select: { id: true, email: true, fullName: true } },
        },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      }),
    );
  }

  async createInvitation(store: StoreContext, invitedByUserId: string, dto: CreateInvitationDto) {
    const email = dto.email.trim().toLowerCase();
    const permissions = this.validatePermissions(dto.role, dto.permissions ?? []);
    const token = randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(token);
    const now = new Date();

    const invitation = await this.storePrisma.run(store, async (tx) => {
      await tx.storeInvitation.updateMany({
        where: {
          storeId: store.storeId,
          email,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { lte: now },
        },
        data: { revokedAt: now },
      });

      const existingMember = await tx.storeMembership.findFirst({
        where: {
          storeId: store.storeId,
          user: { email },
          status: 'ACTIVE',
        },
        select: { id: true },
      });
      if (existingMember) {
        throw new ConflictException('This user is already an active member of the store');
      }

      try {
        return await tx.storeInvitation.create({
          data: {
            storeId: store.storeId,
            merchantId: store.merchantId,
            invitedByUserId,
            email,
            role: dto.role,
            permissions,
            tokenHash,
            expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
          },
          select: { id: true, email: true, role: true, expiresAt: true },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ConflictException('A pending invitation already exists for this email');
        }
        throw error;
      }
    });

    try {
      const storeName = await this.storePrisma.run(store, async (tx) => {
        const record = await tx.store.findUnique({
          where: { id: store.storeId },
          select: { name: true },
        });
        return record?.name ?? 'your store';
      });
      await this.emailService.sendStoreInvitationEmail(email, token, storeName);
    } catch (error) {
      await this.storePrisma.run(store, (tx) =>
        tx.storeInvitation.updateMany({
          where: { id: invitation.id, acceptedAt: null, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      );
      throw error;
    }

    return { id: invitation.id, email: invitation.email, role: invitation.role, expiresAt: invitation.expiresAt };
  }

  async listInvitations(store: StoreContext) {
    return this.storePrisma.run(store, (tx) =>
      tx.storeInvitation.findMany({
        where: {
          storeId: store.storeId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          email: true,
          role: true,
          permissions: true,
          expiresAt: true,
          createdAt: true,
          invitedBy: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async revokeInvitation(store: StoreContext, invitationId: string) {
    const result = await this.storePrisma.run(store, (tx) =>
      tx.storeInvitation.updateMany({
        where: {
          id: invitationId,
          storeId: store.storeId,
          acceptedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
    );
    if (result.count !== 1) throw new NotFoundException('Pending invitation not found');
    return { success: true };
  }

  async updateMember(
    store: StoreContext,
    actorUserId: string,
    membershipId: string,
    dto: UpdateMembershipDto,
  ) {
    const permissions = this.validatePermissions(dto.role, dto.permissions ?? []);
    return this.storePrisma.run(store, async (tx) => {
      const target = await tx.storeMembership.findFirst({
        where: { id: membershipId, storeId: store.storeId, status: 'ACTIVE' },
        select: { id: true, userId: true, role: true },
      });
      if (!target) throw new NotFoundException('Active store membership not found');
      if (target.userId === actorUserId) {
        throw new ForbiddenException('You cannot change your own store role or permissions');
      }
      if (target.role.toUpperCase() === 'OWNER') {
        throw new ForbiddenException('Store owner membership cannot be changed here');
      }

      return tx.storeMembership.update({
        where: { id: target.id },
        data: { role: dto.role, permissions },
        select: {
          id: true,
          role: true,
          permissions: true,
          status: true,
          user: { select: { id: true, email: true, fullName: true } },
        },
      });
    });
  }

  async removeMember(store: StoreContext, actorUserId: string, membershipId: string) {
    return this.storePrisma.run(store, async (tx) => {
      const target = await tx.storeMembership.findFirst({
        where: { id: membershipId, storeId: store.storeId, status: 'ACTIVE' },
        select: { id: true, userId: true, role: true },
      });
      if (!target) throw new NotFoundException('Active store membership not found');
      if (target.userId === actorUserId) {
        throw new ForbiddenException('You cannot remove your own membership');
      }
      if (target.role.toUpperCase() === 'OWNER') {
        throw new ForbiddenException('Store owner membership cannot be removed');
      }

      await tx.storeMembership.update({
        where: { id: target.id },
        data: { status: MembershipStatus.REMOVED },
      });
      return { success: true };
    });
  }

  async acceptInvitation(userId: string, userEmail: string, token: string) {
    const tokenHash = this.hashToken(token);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
      await tx.$queryRaw`SELECT set_config('app.current_invitation_token_hash', ${tokenHash}, true)`;

      const invitation = await tx.storeInvitation.findUnique({
        where: { tokenHash },
      });
      if (
        !invitation ||
        invitation.email.toLowerCase() !== userEmail.toLowerCase() ||
        invitation.acceptedAt ||
        invitation.revokedAt ||
        invitation.expiresAt <= now
      ) {
        throw new UnauthorizedException('Invitation is invalid, expired, or belongs to another email');
      }

      const existing = await tx.storeMembership.findUnique({
        where: { storeId_userId: { storeId: invitation.storeId, userId } },
      });
      if (existing?.status === MembershipStatus.ACTIVE) {
        throw new ConflictException('You are already an active member of this store');
      }
      if (existing?.role.toUpperCase() === 'OWNER') {
        throw new ForbiddenException('An owner membership cannot be replaced by an invitation');
      }

      const consumed = await tx.storeInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { acceptedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException('Invitation has already been used or expired');
      }

      const merchantMembership = await tx.merchantMembership.findUnique({
        where: { merchantId_userId: { merchantId: invitation.merchantId, userId } },
      });
      if (merchantMembership) {
        if (merchantMembership.status !== MembershipStatus.ACTIVE) {
          await tx.merchantMembership.update({
            where: { id: merchantMembership.id },
            data: { status: MembershipStatus.ACTIVE },
          });
        }
      } else {
        await tx.merchantMembership.create({
          data: {
            merchantId: invitation.merchantId,
            userId,
            role: 'MEMBER',
            status: MembershipStatus.ACTIVE,
          },
        });
      }

      const membership = existing
        ? await tx.storeMembership.update({
            where: { id: existing.id },
            data: {
              role: invitation.role,
              permissions: invitation.permissions as Prisma.InputJsonValue,
              status: MembershipStatus.ACTIVE,
            },
            select: { id: true, storeId: true, role: true, status: true },
          })
        : await tx.storeMembership.create({
            data: {
              storeId: invitation.storeId,
              userId,
              role: invitation.role,
              permissions: invitation.permissions as Prisma.InputJsonValue,
              status: MembershipStatus.ACTIVE,
            },
            select: { id: true, storeId: true, role: true, status: true },
          });

      return { success: true, membership };
    });
  }

  private validatePermissions(role: string, permissions: string[]) {
    if (role !== 'STAFF') {
      if (permissions.length > 0) {
        throw new BadRequestException('Custom permissions can only be assigned to STAFF');
      }
      return [];
    }
    const unique = [...new Set(permissions)];
    if (unique.some((permission) => !STAFF_PERMISSION_ALLOWLIST.has(permission))) {
      throw new BadRequestException('One or more requested permissions are not assignable to STAFF');
    }
    return unique;
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}
