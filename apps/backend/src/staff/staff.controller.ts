import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentStore } from '../tenancy/decorators/current-store.decorator';
import { RequireStorePermissions } from '../tenancy/decorators/require-store-permissions.decorator';
import { StoreMembershipGuard, StoreScopedRequest, StoreContext } from '../tenancy/guards/store-membership.guard';
import { StorePermissionsGuard } from '../tenancy/guards/store-permissions.guard';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { UpdateMembershipDto } from './dto/update-membership.dto';
import { StaffService } from './staff.service';

@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
  @RequireStorePermissions('staff.view')
  @Get()
  list(@CurrentStore() store: StoreContext) {
    return this.staffService.listMembers(store);
  }

  @UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
  @RequireStorePermissions('staff.manage')
  @Post('invitations')
  invite(
    @CurrentStore() store: StoreContext,
    @Req() request: StoreScopedRequest,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.staffService.createInvitation(store, request.user.userId, dto);
  }

  @UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
  @RequireStorePermissions('staff.view')
  @Get('invitations')
  listInvitations(@CurrentStore() store: StoreContext) {
    return this.staffService.listInvitations(store);
  }

  @UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
  @RequireStorePermissions('staff.manage')
  @Delete('invitations/:id')
  revokeInvitation(
    @CurrentStore() store: StoreContext,
    @Param('id') id: string,
  ) {
    return this.staffService.revokeInvitation(store, id);
  }

  @UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
  @RequireStorePermissions('staff.manage')
  @Patch(':membershipId')
  updateMember(
    @CurrentStore() store: StoreContext,
    @Req() request: StoreScopedRequest,
    @Param('membershipId') membershipId: string,
    @Body() dto: UpdateMembershipDto,
  ) {
    return this.staffService.updateMember(store, request.user.userId, membershipId, dto);
  }

  @UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
  @RequireStorePermissions('staff.manage')
  @Delete(':membershipId')
  removeMember(
    @CurrentStore() store: StoreContext,
    @Req() request: StoreScopedRequest,
    @Param('membershipId') membershipId: string,
  ) {
    return this.staffService.removeMember(store, request.user.userId, membershipId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('invitations/accept')
  acceptInvitation(
    @Req() request: AuthenticatedRequest,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.staffService.acceptInvitation(
      request.user.userId,
      request.user.email,
      dto.token,
    );
  }
}
