import { ForbiddenException } from '@nestjs/common';
import { StoreScopedRequest } from '../guards/store-membership.guard';
import { resolveCurrentStoreContext } from './current-store.decorator';

describe('resolveCurrentStoreContext', () => {
  const request = {
    headers: {},
    user: {
      userId: 'user-123',
      sessionId: 'session-123',
      email: 'merchant@example.com',
    },
  } as StoreScopedRequest;

  it('returns the store context resolved by the membership guard', () => {
    request.storeContext = {
      storeId: 'store-123',
      merchantId: 'merchant-123',
      membershipId: 'membership-123',
      role: 'OWNER',
    };

    expect(resolveCurrentStoreContext(request)).toEqual(request.storeContext);
  });

  it('rejects access when no trusted store context has been attached', () => {
    delete request.storeContext;

    expect(() => resolveCurrentStoreContext(request)).toThrow(
      ForbiddenException,
    );
  });
});
