import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const jwtService = {
    verifyAsync: jest.fn(),
  };
  const prisma = {
    authSession: {
      findUnique: jest.fn(),
    },
  };

  let guard: JwtAuthGuard;

  const createContext = (authorization?: string): ExecutionContext => {
    const request: Record<string, unknown> = {
      headers: authorization === undefined ? {} : { authorization },
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      request,
    };

    return context as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new JwtAuthGuard(
      jwtService as unknown as JwtService,
      prisma as unknown as PrismaService,
    );
  });

  it('rejects requests without a Bearer token', async () => {
    await expect(guard.canActivate(createContext())).rejects.toThrow(
      UnauthorizedException,
    );
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired JWT', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('invalid token'));

    await expect(
      guard.canActivate(createContext('Bearer invalid-token')),
    ).rejects.toThrow('Invalid or expired access token');
  });

  it('rejects tokens without user and session claims', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 'user-id' });

    await expect(
      guard.canActivate(createContext('Bearer valid-signature')),
    ).rejects.toThrow('Invalid access token');

    expect(prisma.authSession.findUnique).not.toHaveBeenCalled();
  });

  it('rejects revoked sessions', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-id',
      sid: 'session-id',
    });
    prisma.authSession.findUnique.mockResolvedValue({
      id: 'session-id',
      userId: 'user-id',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user: { email: 'user@example.com', status: 'ACTIVE', emailVerifiedAt: new Date() },
    });

    await expect(
      guard.canActivate(createContext('Bearer valid-token')),
    ).rejects.toThrow('Session is no longer active');
  });

  it('allows an active session and attaches the authenticated user', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-id',
      sid: 'session-id',
    });
    prisma.authSession.findUnique.mockResolvedValue({
      id: 'session-id',
      userId: 'user-id',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { email: 'user@example.com', status: 'ACTIVE', emailVerifiedAt: new Date() },
    });

    const context = createContext('Bearer valid-token');
    await expect(guard.canActivate(context)).resolves.toBe(true);

    const request = (context.switchToHttp().getRequest as () => {
      user?: unknown;
    })();
    expect(request.user).toEqual({
      userId: 'user-id',
      sessionId: 'session-id',
      email: 'user@example.com',
    });
  });
});
