import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthVerificationPurpose, Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma.service';
import { AuthService } from './auth.service';
import { AuthEmailService } from './email.service';

describe('AuthService', () => {
  const userId = 'user-1';
  const sessionId = 'session-1';
  const now = new Date();
  let passwordHash: string;

  const prisma: any = {
    user: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    authSession: { updateMany: jest.fn() },
    authRefreshToken: { findUnique: jest.fn(), updateMany: jest.fn() },
    authVerificationToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const jwt: any = { signAsync: jest.fn().mockResolvedValue('access-token') };
  const email: any = {
    sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  };
  let service: AuthService;

  const publicUser = {
    id: userId,
    email: 'test@example.com',
    fullName: 'Test User',
    status: 'ACTIVE',
    emailVerifiedAt: now,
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
      email as AuthEmailService,
    );
  });

  function transactionWith(tx: any) {
    prisma.$transaction.mockImplementation(
      (callback: (client: any) => Promise<unknown>) => callback(tx),
    );
  }

  it('registers an unverified user and sends a verification email without creating a session', async () => {
    const tx: any = {
      user: { create: jest.fn().mockResolvedValue({ ...publicUser, emailVerifiedAt: null }) },
      authVerificationToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    transactionWith(tx);

    const result = await service.register({
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'Correct-Password-123',
    });

    const createArgs = tx.user.create.mock.calls[0][0];
    expect(await argon2.verify(createArgs.data.passwordHash, 'Correct-Password-123')).toBe(true);
    expect(tx.authVerificationToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          purpose: AuthVerificationPurpose.EMAIL_VERIFICATION,
          tokenHash: expect.any(String),
        }),
      }),
    );
    expect(email.sendVerificationEmail).toHaveBeenCalledWith(
      'test@example.com',
      expect.any(String),
    );
    expect(result).not.toHaveProperty('accessToken');
    expect(result).not.toHaveProperty('refreshToken');
  });

  it('maps duplicate-email database errors to ConflictException', async () => {
    const duplicate = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );
    transactionWith({ user: { create: jest.fn().mockRejectedValue(duplicate) } });

    await expect(service.register({
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'Correct-Password-123',
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with a valid password only after email verification', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...publicUser, passwordHash });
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

  it('rejects login for an unverified email without creating a session', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...publicUser,
      emailVerifiedAt: null,
      passwordHash,
    });
    await expect(service.login(
      { email: 'test@example.com', password: 'Correct-Password-123' },
      {},
    )).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password without creating a session', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...publicUser, passwordHash });
    await expect(service.login(
      { email: 'test@example.com', password: 'Wrong-Password-123' },
      {},
    )).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects login for a missing or inactive account', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.login(
      { email: 'missing@example.com', password: 'anything' },
      {},
    )).rejects.toBeInstanceOf(UnauthorizedException);

    prisma.user.findUnique.mockResolvedValue({
      ...publicUser,
      status: 'SUSPENDED',
      passwordHash,
    });
    await expect(service.login(
      { email: 'test@example.com', password: 'Correct-Password-123' },
      {},
    )).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('consumes a valid email verification token and verifies the user', async () => {
    const tx: any = {
      authVerificationToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'verification-1',
          userId,
          purpose: AuthVerificationPurpose.EMAIL_VERIFICATION,
          consumedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: { update: jest.fn().mockResolvedValue({}) },
    };
    transactionWith(tx);
    await expect(service.verifyEmail('v'.repeat(48))).resolves.toEqual({ success: true });
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: userId },
      data: { emailVerifiedAt: expect.any(Date) },
    }));
  });

  it('rejects an unknown refresh token', async () => {
    transactionWith({ authRefreshToken: { findUnique: jest.fn().mockResolvedValue(null) } });
    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('revokes a session when a consumed refresh token is reused', async () => {
    const tx: any = {
      authRefreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'refresh-1', sessionId, consumedAt: now, revokedAt: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      authSession: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    transactionWith(tx);
    await expect(service.refresh('x'.repeat(48))).rejects.toThrow(
      'Refresh token reuse detected; session revoked',
    );
    expect(tx.authSession.updateMany).toHaveBeenCalled();
    expect(tx.authRefreshToken.updateMany).toHaveBeenCalled();
  });

  it('returns a generic response for password reset requests', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.forgotPassword({ email: 'missing@example.com' })).resolves.toEqual({
      message: 'If the account is eligible, an email will be sent with further instructions.',
    });
    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('updates the password and revokes all existing sessions after password reset', async () => {
    const tx: any = {
      authVerificationToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'reset-1',
          userId,
          purpose: AuthVerificationPurpose.PASSWORD_RESET,
          consumedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: { update: jest.fn().mockResolvedValue({}) },
      authSession: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      authRefreshToken: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    transactionWith(tx);
    await expect(service.resetPassword({
      token: 'r'.repeat(48),
      password: 'New-Correct-Password-123',
    })).resolves.toEqual({ success: true });
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: userId },
      data: { passwordHash: expect.any(String) },
    }));
    expect(tx.authSession.updateMany).toHaveBeenCalled();
    expect(tx.authRefreshToken.updateMany).toHaveBeenCalled();
  });

  it('revokes the session and refresh tokens on logout', async () => {
    const tx: any = {
      authSession: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      authRefreshToken: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    transactionWith(tx);
    await expect(service.logout(userId, sessionId)).resolves.toEqual({ success: true });
    expect(tx.authSession.updateMany).toHaveBeenCalledWith({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.authRefreshToken.updateMany).toHaveBeenCalledWith({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('returns only public fields for the current active verified user', async () => {
    prisma.user.findUnique.mockResolvedValue(publicUser);
    await expect(service.getCurrentUser(userId)).resolves.toEqual(publicUser);
    expect(prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      select: expect.objectContaining({ id: true, email: true, fullName: true }),
    }));
  });
});
