import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  STORE_PERMISSIONS_KEY,
  StorePermission,
} from '../decorators/require-store-permissions.decorator';
import { StoreScopedRequest } from './store-membership.guard';

@Injectable()
export class StorePermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<StorePermission[]>(
      STORE_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? [];

    if (required.length === 0) return true;

    const request = context.switchToHttp().getRequest<StoreScopedRequest>();
    const granted = request.storeContext?.permissions ?? [];
    const hasAllPermissions = granted.includes('*') ||
      required.every((permission) => granted.includes(permission));

    if (!hasAllPermissions) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }

    return true;
  }
}
