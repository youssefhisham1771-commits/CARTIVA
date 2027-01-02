import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request = require('supertest');

import { AppModule } from '../app.module';
import { PrismaService } from '../prisma.service';

describe('Products API (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  let accessToken: string;
  let userId: string;
  let sessionId: string;
  let storeAId: string;
  let storeBId: string;
  let productBId: string;

  const suffix = randomUUID();
  const now = new Date();

  async function seedProduct(storeId: string, name: string, slug: string) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_store_id', ${storeId}, true)`;
      return tx.product.create({
        data: { storeId, name, slug, updatedAt: new Date() },
      });
    });
  }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes('cartiva_ci')) {
      throw new Error('PostgreSQL integration tests must use the isolated cartiva_ci database');
    }

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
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

    const dbRole = await prisma.$queryRaw<Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>>`
      SELECT current_user, r.rolsuper, r.rolbypassrls
      FROM pg_roles r WHERE r.rolname = current_user
    `;
    expect(dbRole[0]).toMatchObject({
      current_user: 'cartiva_app',
      rolsuper: false,
      rolbypassrls: false,
    });

    userId = randomUUID();
    sessionId = randomUUID();

    const user = await prisma.user.create({
      data: {
        id: userId,
        email: `integration-${suffix}@cartiva.test`,
        fullName: 'CARTIVA Integration User',
        emailVerifiedAt: now,
      },
    });

    const merchant = await prisma.merchant.create({
      data: {
        ownerUserId: user.id,
        businessName: `Integration Merchant ${suffix.slice(0, 8)}`,
        countryCode: 'EG',
      },
    });

    await prisma.merchantMembership.create({
      data: { merchantId: merchant.id, userId: user.id, role: 'OWNER', status: 'ACTIVE' },
    });

    const storeA = await prisma.store.create({
      data: {
        merchantId: merchant.id,
        name: 'Integration Store A',
        slug: `integration-a-${suffix.slice(0, 8)}`,
      },
    });
    const storeB = await prisma.store.create({
      data: {
        merchantId: merchant.id,
        name: 'Integration Store B',
        slug: `integration-b-${suffix.slice(0, 8)}`,
      },
    });
    storeAId = storeA.id;
    storeBId = storeB.id;

    await prisma.storeMembership.create({
      data: {
        storeId: storeAId,
        userId: user.id,
        role: 'OWNER',
        status: 'ACTIVE',
        permissions: [],
      },
    });

    await prisma.authSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    accessToken = await jwt.signAsync({ sub: user.id, sid: sessionId });

    await seedProduct(storeAId, 'Store A product', `store-a-${suffix.slice(0, 8)}`);
    const productB = await seedProduct(
      storeBId,
      'Store B private product',
      `store-b-${suffix.slice(0, 8)}`,
    );
    productBId = productB.id;
  }, 30000);

  afterAll(async () => {
    await app?.close();
  });

  it('authenticates the request against a persisted, active database session', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-store-id', storeAId);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe('Store A product');
  });

  it('rejects a user without an active membership in the requested store', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-store-id', storeBId);

    expect(response.status).toBe(403);
  });

  it('does not reveal another store product through the HTTP API', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/products/${productBId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-store-id', storeAId);

    expect(response.status).toBe(404);
  });

  it('enforces RLS even when a query attempts to read another store directly', async () => {
    const visible = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_store_id', ${storeAId}, true)`;
      return tx.product.findMany({ where: { storeId: storeBId } });
    });

    expect(visible).toHaveLength(0);
  });

  it('creates a product and variant through HTTP using the transaction-local tenant context', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-store-id', storeAId)
      .send({
        name: 'HTTP-created product',
        slug: `http-created-${suffix.slice(0, 8)}`,
        variants: [{
          sku: `SKU-${suffix.slice(0, 8)}`,
          priceAmount: '129.9900',
          currency: 'EGP',
          attributes: { color: 'navy' },
        }],
      });

    expect(response.status).toBe(201);
    expect(response.body.storeId).toBe(storeAId);
    expect(response.body.variants).toHaveLength(1);
    expect(response.body.variants[0].sku).toBe(`SKU-${suffix.slice(0, 8)}`);
  });

  it('limits the runtime database role to the operations the API currently needs', async () => {
    const privileges = await prisma.$queryRaw<Array<{
      users_delete: boolean;
      products_update: boolean;
      products_delete: boolean;
      domains_select: boolean;
      subscriptions_select: boolean;
    }>>`
      SELECT
        has_table_privilege(current_user, 'public.users', 'DELETE') AS users_delete,
        has_table_privilege(current_user, 'public.products', 'UPDATE') AS products_update,
        has_table_privilege(current_user, 'public.products', 'DELETE') AS products_delete,
        has_table_privilege(current_user, 'public.domains', 'SELECT') AS domains_select,
        has_table_privilege(current_user, 'public.subscriptions', 'SELECT') AS subscriptions_select
    `;

    expect(privileges[0]).toEqual({
      users_delete: false,
      products_update: false,
      products_delete: false,
      domains_select: false,
      subscriptions_select: false,
    });
  });

  it('does not retain app.current_store_id after a transaction returns its connection', async () => {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_store_id', ${storeAId}, true)`;
    });

    const state = await prisma.$transaction(async (tx) =>
      tx.$queryRaw<Array<{ store_id: string | null }>>`
        SELECT NULLIF(current_setting('app.current_store_id', true), '') AS store_id
      `,
    );

    expect(state[0].store_id).toBeNull();
  });

  it('rejects a revoked persisted session', async () => {
    await prisma.authSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-store-id', storeAId);

    expect(response.status).toBe(401);
  });
});
