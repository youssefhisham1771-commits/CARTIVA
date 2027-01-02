import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { StorePermissionsGuard } from './store-permissions.guard';
import { STORE_PERMISSIONS_KEY } from '../decorators/require-store-permissions.decorator';

describe('StorePermissionsGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new StorePermissionsGuard(reflector);
  const makeContext = (permissions?: string[]): ExecutionContext => ({
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        storeContext:
          permissions === undefined ? undefined : { permissions },
      }),
    }),
  } as unknown as ExecutionContext);

  beforeEach(() => jest.clearAllMocks());

  it('allows a request when all required permissions are present', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['products.view']);
    expect(guard.canActivate(makeContext(['products.view']))).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      STORE_PERMISSIONS_KEY,
      expect.any(Array),
    );
  });

  it('requires every permission when multiple permissions are declared', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'products.view',
      'orders.view',
    ]);

    expect(
      guard.canActivate(makeContext(['products.view', 'orders.view'])),
    ).toBe(true);
  });

  it('rejects a request when one of multiple required permissions is missing', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'products.view',
      'orders.view',
    ]);

    expect(() =>
      guard.canActivate(makeContext(['products.view'])),
    ).toThrow(ForbiddenException);
  });

  it('allows owners with the wildcard permission', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'products.manage',
    ]);
    expect(guard.canActivate(makeContext(['*']))).toBe(true);
  });

  it('rejects a request missing a required permission', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'products.manage',
    ]);
    expect(() =>
      guard.canActivate(makeContext(['products.view'])),
    ).toThrow(ForbiddenException);
  });

  it('rejects a request without a verified store context when permission is required', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'products.view',
    ]);

    expect(() => guard.canActivate(makeContext())).toThrow(
      ForbiddenException,
    );
  });

  it('allows routes without permission metadata', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    expect(guard.canActivate(makeContext([]))).toBe(true);
  });
});
