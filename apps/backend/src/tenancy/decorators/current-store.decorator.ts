import {
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import {
  StoreContext,
  StoreScopedRequest,
} from '../guards/store-membership.guard';

/**
 * Returns the trusted store context attached by StoreMembershipGuard.
 * Controllers must apply StoreMembershipGuard before using this decorator.
 */
export const CurrentStore = createParamDecorator(
  (_data: unknown, context: ExecutionContext): StoreContext => {
    const request = context.switchToHttp().getRequest<StoreScopedRequest>();

    if (!request.storeContext) {
      throw new ForbiddenException('Store context is not available');
    }

    return request.storeContext;
  },
);
