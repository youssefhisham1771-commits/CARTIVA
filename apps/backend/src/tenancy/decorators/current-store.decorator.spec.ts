import { ForbiddenException } from '@nestjs/common';
import { StoreScopedRequest } from '../guards/store-membership.guard';
import { resolveCurrentStoreContext } from './current-store.decorator';

describe('resolveCurrentStoreContext', () => {
  const createRequest = (): StoreScopedRequest => ({
    headers: {},
    user: {
      userId: 'user-123',
      sessionId: 'session-123',
      email: 'merchant@example.com',
    },
  });

  it('returns the store context resolved by the membership guard', () => {
    const request = createRequest();
    request.storeContext = {
      storeId: 'store-123',
      merchantId: 'merchant-123',
      membershipId: 'membership-123',
      role: 'OWNER',
      permissions: [],
    };

    expect(resolveCurrentStoreContext(request)).toEqual(request.storeContext);
  });

  it('rejects access when no trusted store context has been attached', () => {
    const request = createRequest();

    expect(() => resolveCurrentStoreContext(request)).toThrow(
      ForbiddenException,
    );
  });
});
