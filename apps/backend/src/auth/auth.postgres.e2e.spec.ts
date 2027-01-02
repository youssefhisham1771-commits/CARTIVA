import { INestApplication, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');

import { AppModule } from '../../app.module';
import { PrismaService } from '../../prisma.service';
import { AuthService } from '../auth.service';
import { AuthEmailService } from '../email.service';

describe('Auth lifecycle (PostgreSQL integration)', () => {
  let app: INestApplication | undefined;
  let prisma: PrismaService;
  let auth: AuthService;
  let verificationToken: string;
  const emailServiceMock = {
    sendVerificationEmail: jest.fn(async (_email: string, token: string) => {
      verificationToken = token;
    }),
    sendPasswordResetEmail: jest.fn(async () => undefined),
  };

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes('cartiva_ci')) {
      throw new Error('Auth PostgreSQL integration tests must use the isolated cartiva_ci database');
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AuthEmailService)
      .useValue(emailServiceMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }));
    await app.init();

    prisma = app.get(PrismaService);
    auth = app.get(AuthService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('persists registration, verification, login, refresh rotation and reuse revocation', async () => {
    const suffix = randomUUID();
    const email = `auth-integration-${suffix}@cartiva.test`;
    const password = 'Cartiva-Integration-Password-123!';

    const registration = await auth.register({
      fullName: 'CARTIVA Auth Integration',
      email,
      password,
    });

    expect(registration.user.email).toBe(email);
    expect(emailServiceMock.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(verificationToken).toBeDefined();

    await expect(auth.verifyEmail(verificationToken)).resolves.toEqual({ success: true });

    const login = await auth.login(
      { email, password },
      { userAgent: 'CARTIVA Auth Integration Test', ipAddress: '127.0.0.1' },
    );

    expect(login.accessToken).toBeTruthy();
    expect(login.refreshToken).toBeTruthy();

    await request(app!.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.accessToken}`)
      .expect(200);

    const rotated = await auth.refresh(login.refreshToken);
    expect(rotated.refreshToken).toBeTruthy();
    expect(rotated.refreshToken).not.toBe(login.refreshToken);

    const payload = await app!.getHttpServer();
    expect(payload).toBeDefined();

    await expect(auth.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    const session = await prisma.authSession.findFirst({
      where: { user: { email } },
      include: { refreshTokens: true },
    });

    expect(session).not.toBeNull();
    expect(session!.revokedAt).toBeInstanceOf(Date);
    expect(session!.refreshTokens).toHaveLength(2);
    expect(session!.refreshTokens.every((token) => token.revokedAt instanceof Date)).toBe(true);

    await request(app!.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.accessToken}`)
      .expect(401);

    await expect(auth.refresh(rotated.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
