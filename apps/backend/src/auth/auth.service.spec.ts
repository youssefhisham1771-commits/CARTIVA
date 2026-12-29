import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const userId = 'user-1';
  const sessionId = 'session-1';
  const now = new Date();
  let passwordHash: string;

  const prisma: any = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    authSession: {
      updateMany: jest.fn(),
    },
    authRefreshToken: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const jwt: any = {
    signAsync: jest.fn().mockResolvedValue('access-token'),
  };

  let service: AuthService;

  const publicUser = {
    id: userId,
    email: 'test@example.com',
    fullName: 'Test User',
    status: 'ACTIVE',
    emailVerifiedAt: null,
    createdAt: now,
  };

  beforeAll(async () => {
    passwordHash = await argon2.hash('Correct-Password-123', {
      type: argon2.argon2id,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      prisma as PrismaService,
      jwt as JwtService,
    );
  });

  function transactionWith(tx: any) {
    prisma.$transaction.mockImplementation(
      (callback: (client: any) => Promise<unknown>) => callback(tx),
    );
  }

  it('registers a user with a hashed password and creates a session', async () => {
    const tx: any = {
      user: { create: jest.fn().mockResolvedValue(publicUser) },
      authSession: { create: jest.fn().mockResolvedValue({ id: sessionId }) },
      authRefreshToken: { create: jest.fn().mockResolvedValue({}) },
    };
    transactionWith(tx);

    const result = await service.register(
      {
        email: 'test@example.com',
        fullName: 'Test User',
        password: 'Correct-Password-123',
      },
      {},
    );

    expect(tx.user.create).toHaveBeenCalledTimes(1);
    const createArgs = tx.user.create.mock.calls[0][0];
    expect(createArgs.data.passwordHash).not.toBe('Correct-Password-123');
    await expect(
      argon2.verify(createArgs.data.passwordHash, 'Correct-Password-123'),
    ).resolves.toBe(true);
    expect(tx.authSession.create).toHaveBeenCalledTimes(1);
    expect(tx.authRefreshToken.create).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      tokenType: 'Bearer',
      accessToken: 'access-token',
      user: { id: userId, email: 'test@example.com' },
    });
    expect(result.refreshToken).toBeTruthy();
  });

  it('maps duplicate-email database errors to ConflictException', async () => {
    const duplicate = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );
    transactionWith({
      user: { create: jest.fn().mockRejectedValue(duplicate) },
    });

    await expect(
      service.register(
        {
          email: 'test@example.com',
          fullName: 'Test User',
          password: 'Correct-Password-123',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with a valid password and creates a session', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...publicUser,
      passwordHash,
    });

    const tx: any = {
      authSession: { create: jest.fn().mockResolvedValue({ id: sessionId }) },
      authRefreshToken: { create: jest.fn().mockResolvedValue({}) },
    };
    transactionWith(tx);

    const result = await service.login(
      { email: 'test@example.com', password: 'Correct-Password-123' },
      {},
    );

    expect(result.accessToken).toBe('access-token');
    expect(result.user).toEqual(publicUser);
    expect(tx.authSession.create).toHaveBeenCalledTimes(1);
  });

  it('rejects an incorrect password without creating a session', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...publicUser,
      passwordHash,
    });

    await expect(
      service.login(
        { email: 'test@example.com', password: 'Wrong-Password-123' },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects login for a missing or inactive account', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login(
        { email: 'missing@example.com', password: 'anything' },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    prisma.user.findUnique.mockResolvedValue({
      ...publicUser,
      status: 'SUSPENDED',
      passwordHash,
    });

    await expect(
      service.login(
        { email: 'test@example.com', password: 'Correct-Password-123' },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unknown refresh token', async () => {
    transactionWith({
      authRefreshToken: { findUnique: jest.fn().mockResolvedValue(null) },
    });

    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revokes a session when a consumed refresh token is reused', async () => {
    const tx: any = {
      authRefreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'refresh-1',
          sessionId,
          consumedAt: now,
          revokedAt: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      authSession: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionWith(tx);

    await expect(service.refresh('x'.repeat(48))).rejects.toThrow(
      'Refresh token reuse detected; session revoked',
    );

    expect(tx.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: sessionId, revokedAt: null },
      }),
    );
    expect(tx.authRefreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { sessionId, revokedAt: null },
      }),
    );
  });

  it('revokes the session and refresh tokens on logout', async () => {
    const tx: any = {
      authSession: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      authRefreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionWith(tx);

    await expect(service.logout(userId, sessionId)).resolves.toEqual({
      success: true,
    });

    expect(tx.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: sessionId, userId, revokedAt: null },
      }),
    );
    expect(tx.authRefreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { sessionId, revokedAt: null },
      }),
    );
  });

  it('returns only public fields for the current active user', async () => {
    prisma.user.findUnique.mockResolvedValue(publicUser);

    await expect(service.getCurrentUser(userId)).resolves.toEqual(publicUser);

    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          id: true,
          email: true,
          fullName: true,
        }),
      }),
    );
  });
});
