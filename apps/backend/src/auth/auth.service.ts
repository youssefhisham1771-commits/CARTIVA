import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthVerificationPurpose, Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { EmailDto } from './dto/email.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthEmailService } from './email.service';
import { PrismaService } from '../prisma.service';

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const GENERIC_EMAIL_RESPONSE = {
  message: 'If the account is eligible, an email will be sent with further instructions.',
};

type PublicUser = Pick<User, 'id' | 'email' | 'fullName' | 'status' | 'emailVerifiedAt' | 'createdAt'>;

interface SessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}

interface IssuedSession {
  sessionId: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: AuthEmailService,
  ) {}

  async register(dto: RegisterDto) {
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });
    const rawToken = this.generateRefreshToken();

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            fullName: dto.fullName,
            email: dto.email,
            passwordHash,
          },
          select: {
            id: true,
            email: true,
            fullName: true,
            status: true,
            emailVerifiedAt: true,
            createdAt: true,
          },
        });
        await this.issueVerificationToken(
          tx,
          created.id,
          AuthVerificationPurpose.EMAIL_VERIFICATION,
          rawToken,
          EMAIL_TOKEN_TTL_MS,
        );
        return created;
      });

      await this.emailService.sendVerificationEmail(user.email, rawToken);
      return {
        message: 'Account created. Check your email to verify your address before signing in.',
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          emailVerifiedAt: user.emailVerifiedAt,
        },
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginDto, metadata: SessionMetadata) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });

    if (!user || !user.passwordHash || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid email or password');
    }

    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(user.passwordHash, dto.password);
    } catch {
      passwordMatches = false;
    }

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('Please verify your email before signing in');
    }

    const session = await this.prisma.$transaction((tx) =>
      this.createSession(tx, user.id, metadata),
    );

    const publicUser: PublicUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
    };

    return this.buildAuthResponse(publicUser, session);
  }

  async verifyEmail(token: string): Promise<{ success: true }> {
    const now = new Date();
    const tokenHash = this.hashToken(token);
    await this.prisma.$transaction(async (tx) => {
      const stored = await tx.authVerificationToken.findUnique({
        where: { tokenHash },
      });
      if (
        !stored ||
        stored.purpose !== AuthVerificationPurpose.EMAIL_VERIFICATION ||
        stored.consumedAt ||
        stored.expiresAt <= now
      ) {
        throw new UnauthorizedException('Invalid or expired verification link');
      }
      const consumed = await tx.authVerificationToken.updateMany({
        where: {
          id: stored.id,
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException('Invalid or expired verification link');
      }
      await tx.user.update({
        where: { id: stored.userId },
        data: { emailVerifiedAt: now },
      });
    });
    return { success: true };
  }

  async resendVerification(dto: EmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, email: true, emailVerifiedAt: true, status: true },
    });
    if (!user || user.emailVerifiedAt || user.status !== 'ACTIVE') {
      return GENERIC_EMAIL_RESPONSE;
    }

    const token = this.generateRefreshToken();
    await this.prisma.$transaction((tx) =>
      this.issueVerificationToken(
        tx,
        user.id,
        AuthVerificationPurpose.EMAIL_VERIFICATION,
        token,
        EMAIL_TOKEN_TTL_MS,
      ),
    );
    await this.emailService.sendVerificationEmail(user.email, token);
    return GENERIC_EMAIL_RESPONSE;
  }

  async forgotPassword(dto: EmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, email: true, status: true },
    });
    if (!user || user.status !== 'ACTIVE') {
      return GENERIC_EMAIL_RESPONSE;
    }

    const token = this.generateRefreshToken();
    await this.prisma.$transaction((tx) =>
      this.issueVerificationToken(
        tx,
        user.id,
        AuthVerificationPurpose.PASSWORD_RESET,
        token,
        RESET_TOKEN_TTL_MS,
      ),
    );
    await this.emailService.sendPasswordResetEmail(user.email, token);
    return GENERIC_EMAIL_RESPONSE;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ success: true }> {
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });
    const now = new Date();
    const tokenHash = this.hashToken(dto.token);

    await this.prisma.$transaction(async (tx) => {
      const stored = await tx.authVerificationToken.findUnique({
        where: { tokenHash },
      });
      if (
        !stored ||
        stored.purpose !== AuthVerificationPurpose.PASSWORD_RESET ||
        stored.consumedAt ||
        stored.expiresAt <= now
      ) {
        throw new UnauthorizedException('Invalid or expired password reset link');
      }

      const consumed = await tx.authVerificationToken.updateMany({
        where: {
          id: stored.id,
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException('Invalid or expired password reset link');
      }

      await tx.user.update({
        where: { id: stored.userId },
        data: { passwordHash },
      });
      await tx.authSession.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.authRefreshToken.updateMany({
        where: { session: { userId: stored.userId }, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.authVerificationToken.updateMany({
        where: {
          userId: stored.userId,
          purpose: AuthVerificationPurpose.PASSWORD_RESET,
          consumedAt: null,
        },
        data: { consumedAt: now },
      });
    });

    return { success: true };
  }

  async refresh(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    const replacementToken = this.generateRefreshToken();
    const replacementHash = this.hashToken(replacementToken);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const stored = await tx.authRefreshToken.findUnique({
        where: { tokenHash },
        include: {
          session: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  fullName: true,
                  status: true,
                  emailVerifiedAt: true,
                  createdAt: true,
                },
              },
            },
          },
        },
      });

      if (!stored) return { kind: 'invalid' as const };

      if (stored.consumedAt || stored.revokedAt) {
        await tx.authSession.updateMany({
          where: { id: stored.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.authRefreshToken.updateMany({
          where: { sessionId: stored.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { kind: 'reuse' as const };
      }

      if (
        stored.expiresAt <= now ||
        stored.session.revokedAt ||
        stored.session.expiresAt <= now ||
        stored.session.user.status !== 'ACTIVE' ||
        !stored.session.user.emailVerifiedAt
      ) {
        return { kind: 'invalid' as const };
      }

      const consumed = await tx.authRefreshToken.updateMany({
        where: {
          id: stored.id,
          consumedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });

      if (consumed.count !== 1) {
        await tx.authSession.updateMany({
          where: { id: stored.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.authRefreshToken.updateMany({
          where: { sessionId: stored.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { kind: 'reuse' as const };
      }

      await tx.authRefreshToken.create({
        data: {
          sessionId: stored.sessionId,
          tokenHash: replacementHash,
          expiresAt: stored.session.expiresAt,
        },
      });
      await tx.authRefreshToken.update({
        where: { id: stored.id },
        data: { replacedBy: { connect: { tokenHash: replacementHash } } },
      });
      await tx.authSession.update({
        where: { id: stored.sessionId },
        data: { lastUsedAt: now },
      });

      return {
        kind: 'rotated' as const,
        sessionId: stored.sessionId,
        refreshToken: replacementToken,
        user: stored.session.user,
      };
    });

    if (result.kind !== 'rotated') {
      throw new UnauthorizedException(
        result.kind === 'reuse'
          ? 'Refresh token reuse detected; session revoked'
          : 'Invalid or expired refresh token',
      );
    }

    return this.buildAuthResponse(
      result.user,
      { sessionId: result.sessionId, refreshToken: result.refreshToken },
    );
  }

  async logout(userId: string, sessionId: string): Promise<{ success: true }> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.authSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.authRefreshToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
    });
    return { success: true };
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });
    if (!user || user.status !== 'ACTIVE' || !user.emailVerifiedAt) {
      throw new UnauthorizedException('Account is not active or email is not verified');
    }
    return user;
  }

  private async issueVerificationToken(
    tx: Prisma.TransactionClient,
    userId: string,
    purpose: AuthVerificationPurpose,
    rawToken: string,
    ttlMs: number,
  ): Promise<void> {
    const now = new Date();
    await tx.authVerificationToken.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: now },
    });
    await tx.authVerificationToken.create({
      data: {
        userId,
        purpose,
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(now.getTime() + ttlMs),
      },
    });
  }

  private async createSession(
    tx: Prisma.TransactionClient,
    userId: string,
    metadata: SessionMetadata,
  ): Promise<IssuedSession> {
    const refreshToken = this.generateRefreshToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const session = await tx.authSession.create({
      data: {
        userId,
        userAgent: metadata.userAgent?.slice(0, 512),
        ipAddress: metadata.ipAddress?.slice(0, 45),
        expiresAt,
      },
      select: { id: true },
    });
    await tx.authRefreshToken.create({
      data: {
        sessionId: session.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      },
    });
    return { sessionId: session.id, refreshToken };
  }

  private async buildAuthResponse(user: PublicUser, session: IssuedSession) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      sid: session.sessionId,
    });
    return {
      tokenType: 'Bearer' as const,
      accessToken,
      refreshToken: session.refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user,
    };
  }

  private generateRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
