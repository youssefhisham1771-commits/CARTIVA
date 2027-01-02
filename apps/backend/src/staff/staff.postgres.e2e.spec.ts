import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { AppModule } from '../app.module';
import { AuthEmailService } from '../auth/email.service';
import { PrismaService } from '../prisma.service';

describe('Store staff API (PostgreSQL integration)', () => {
  let app: INestApplication | undefined;
  let prisma: PrismaService;
  let jwt: JwtService;
  let ownerToken: string;
  let invitedUserToken: string;
  let ownerUserId: string;
  let invitedUserId: string;
  let storeId: string;
  let ownerMembershipId: string;
  let invitationToken = '';
  const suffix = randomUUID();
  const now = new Date();

  const emailMock = {
    sendVerificationEmail: jest.fn(),
    sendPasswordResetEmail: jest.fn(),
    sendStoreInvitationEmail: jest.fn(async (_email: string, token: string) => {
      invitationToken = token;
    }),
  };

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes('cartiva_ci')) {
      throw new Error('Staff PostgreSQL integration tests must use the isolated cartiva_ci database');
    }

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthEmailService)
      .useValue(emailMock)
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
    jwt = app.get(JwtService);

    const role = await prisma.$queryRaw<Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>>`
      SELECT current_user, r.rolsuper, r.rolbypassrls
      FROM pg_roles r WHERE r.rolname = current_user
    `;
    expect(role[0]).toMatchObject({
      current_user: 'cartiva_app',
      rolsuper: false,
      rolbypassrls: false,
    });

    ownerUserId = randomUUID();
    invitedUserId = randomUUID();
    const ownerEmail = `staff-owner-${suffix}@cartiva.test`;
    const invitedEmail = `staff-invitee-${suffix}@cartiva.test`;

    await Promise.all([
      prisma.user.create({
        data: { id: ownerUserId, email: ownerEmail, fullName: 'Staff Owner', emailVerifiedAt: now },
      }),
      prisma.user.create({
        data: { id: invitedUserId, email: invitedEmail, fullName: 'Invited Staff', emailVerifiedAt: now },
      }),
    ]);

    const fixture = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_user_id', ${ownerUserId}, true)`;
      const merchant = await tx.merchant.create({
        data: {
          ownerUserId,
          businessName: `Staff Integration ${suffix.slice(0, 8)}`,
          countryCode: 'EG',
          memberships: {
            create: { userId: ownerUserId, role: 'OWNER', status: 'ACTIVE' },
          },
        },
      });
      const store = await tx.store.create({
        data: {
          merchantId: merchant.id,
          name: 'Staff Integration Store',
          slug: `staff-integration-${suffix.slice(0, 8)}`,
          memberships: {
            create: { userId: ownerUserId, role: 'OWNER', status: 'ACTIVE', permissions: [] },
          },
        },
        include: { memberships: true },
      });
      return { store, ownerMembership: store.memberships[0] };
    });

    storeId = fixture.store.id;
    ownerMembershipId = fixture.ownerMembership.id;

    const sessions = await Promise.all([
      prisma.authSession.create({
        data: { userId: ownerUserId, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      }),
      prisma.authSession.create({
        data: { userId: invitedUserId, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      }),
    ]);
    ownerToken = await jwt.signAsync({ sub: ownerUserId, sid: sessions[0].id });
    invitedUserToken = await jwt.signAsync({ sub: invitedUserId, sid: sessions[1].id });
  }, 30000);

  afterAll(async () => {
    await app?.close();
  });

  it('lists members only inside the verified store context', async () => {
    const response = await request(app!.getHttpServer())
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(ownerMembershipId);
    expect(response.body[0].user.id).toBe(ownerUserId);
  });

  it('creates a time-limited invitation without exposing its raw token in the API response', async () => {
    const response = await request(app!.getHttpServer())
      .post('/api/v1/staff/invitations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .send({
        email: `staff-invitee-${suffix}@cartiva.test`,
        role: 'STAFF',
        permissions: ['products.view'],
      })
      .expect(201);

    expect(response.body.email).toBe(`staff-invitee-${suffix}@cartiva.test`);
    expect(response.body.role).toBe('STAFF');
    expect(response.body.token).toBeUndefined();
    expect(invitationToken).toBeTruthy();
    expect(emailMock.sendStoreInvitationEmail).toHaveBeenCalledTimes(1);

    const pending = await request(app!.getHttpServer())
      .get('/api/v1/staff/invitations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);
    expect(pending.body).toHaveLength(1);
    expect(pending.body[0].email).toBe(`staff-invitee-${suffix}@cartiva.test`);
  });

  it('accepts an invitation only for the verified matching email and activates store and merchant membership', async () => {
    await request(app!.getHttpServer())
      .post('/api/v1/staff/invitations/accept')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ token: invitationToken })
      .expect(401);

    await request(app!.getHttpServer())
      .post('/api/v1/staff/invitations/accept')
      .set('Authorization', `Bearer ${invitedUserToken}`)
      .send({ token: invitationToken })
      .expect(201);

    const memberList = await request(app!.getHttpServer())
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);

    expect(memberList.body).toHaveLength(2);
    const invited = memberList.body.find((member: { user: { id: string } }) =>
      member.user.id === invitedUserId,
    );
    expect(invited).toMatchObject({
      role: 'STAFF',
      status: 'ACTIVE',
      permissions: ['products.view'],
    });

    await request(app!.getHttpServer())
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${invitedUserToken}`)
      .set('x-store-id', storeId)
      .expect(403);

    await request(app!.getHttpServer())
      .post('/api/v1/staff/invitations/accept')
      .set('Authorization', `Bearer ${invitedUserToken}`)
      .send({ token: invitationToken })
      .expect(401);
  });

  it('allows the owner to change another member role and remove that member without deleting the row', async () => {
    const members = await request(app!.getHttpServer())
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);
    const invited = members.body.find((member: { user: { id: string } }) =>
      member.user.id === invitedUserId,
    );
    expect(invited).toBeDefined();

    const updated = await request(app!.getHttpServer())
      .patch(`/api/v1/staff/${invited.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .send({ role: 'MANAGER' })
      .expect(200);
    expect(updated.body.role).toBe('MANAGER');

    await request(app!.getHttpServer())
      .delete(`/api/v1/staff/${invited.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);

    const remaining = await request(app!.getHttpServer())
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);
    expect(remaining.body).toHaveLength(1);

    await request(app!.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${invitedUserToken}`)
      .set('x-store-id', storeId)
      .expect(403);
  });

  it('allows pending invitations to be revoked by an authorized store manager', async () => {
    const created = await request(app!.getHttpServer())
      .post('/api/v1/staff/invitations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .send({
        email: `revoke-${suffix}@cartiva.test`,
        role: 'STAFF',
      })
      .expect(201);

    await request(app!.getHttpServer())
      .delete(`/api/v1/staff/invitations/${created.body.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);

    const pending = await request(app!.getHttpServer())
      .get('/api/v1/staff/invitations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(200);
    expect(pending.body).toHaveLength(0);
  });

  it('does not allow an administrator to grant the OWNER role through invitations', async () => {
    await request(app!.getHttpServer())
      .post('/api/v1/staff/invitations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .send({
        email: `another-${suffix}@cartiva.test`,
        role: 'OWNER',
      })
      .expect(400);
  });

  it('prevents a user from removing their own owner membership', async () => {
    await request(app!.getHttpServer())
      .delete(`/api/v1/staff/${ownerMembershipId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', storeId)
      .expect(403);
  });

  it('enforces store invitation RLS when neither store nor invitation-token context is present', async () => {
    const visible = await prisma.$transaction((tx) =>
      tx.storeInvitation.findMany({ where: { storeId } }),
    );
    expect(visible).toHaveLength(0);
  });
});
