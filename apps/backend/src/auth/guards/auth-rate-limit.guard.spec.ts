import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RedisService } from '../../redis.module';
import { AuthRateLimitGuard } from './auth-rate-limit.guard';

describe('AuthRateLimitGuard', () => {
  const redis = {
    client: { eval: jest.fn() },
  };

  let guard: AuthRateLimitGuard;

  const contextFor = (
    route: string,
    body: Record<string, unknown> = {},
  ): ExecutionContext => {
    const request = { ip: '127.0.0.1', route: { path: route }, body };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new AuthRateLimitGuard(redis as unknown as RedisService);
  });

  it('checks IP and normalized account limits for login', async () => {
    redis.client.eval.mockResolvedValue(1);

    await expect(
      guard.canActivate(contextFor('/auth/login', { email: ' Test@Example.com ' })),
    ).resolves.toBe(true);

    expect(redis.client.eval).toHaveBeenCalledTimes(2);
    const accountKey = redis.client.eval.mock.calls[1][2] as string;
    expect(accountKey).toContain('auth:rate:account:login:');
  });

  it('rejects requests over the IP limit', async () => {
    redis.client.eval.mockResolvedValue(21);

    await expect(
      guard.canActivate(contextFor('/auth/login', { email: 'test@example.com' })),
    ).rejects.toMatchObject({
      getStatus: expect.any(Function),
      response: 'Too many authentication attempts. Please try again later.',
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    expect(redis.client.eval).toHaveBeenCalledTimes(1);
  });

  it('rejects requests over the account limit', async () => {
    redis.client.eval
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(6);

    await expect(
      guard.canActivate(contextFor('/auth/login', { email: 'test@example.com' })),
    ).rejects.toBeInstanceOf(TooManyRequestsException);
  });

  it('fails closed when Redis is unavailable', async () => {
    redis.client.eval.mockRejectedValue(new Error('Redis unavailable'));

    await expect(
      guard.canActivate(contextFor('/auth/login')),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('does not limit authenticated non-public routes', async () => {
    await expect(
      guard.canActivate(contextFor('/auth/me')),
    ).resolves.toBe(true);

    expect(redis.client.eval).not.toHaveBeenCalled();
  });
});
