
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request = require('supertest');

import { AppModule } from '../app.module';
import { PrismaService } from '../prisma.service';
import { RedisService } from '../redis.module';
import { AuthRateLimitGuard } from '../auth/guards/auth-rate-limit.guard';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SESSION_ID = '22222222-2222-4222-8222-222222222222';

const STORE_ID = '33333333-3333-4333-8333-333333333333';
const STORE_B_ID = '77777777-7777-4777-8777-777777777777';

const PRODUCT_ID = '44444444-4444-4444-8444-444444444444';
const PRODUCT_B_ID = '88888888-8888-4888-8888-888888888888';

describe('Products API (E2E)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let accessToken: string;

  const mockProduct = {
    id: PRODUCT_ID,
    storeId: STORE_ID,
    name: 'Test Product',
    slug: 'test-product',
    description: 'E2E test product',
    variants: [],
  };

  const tx = {
    $queryRaw: jest.fn(),
    storeMembership: { findFirst: jest.fn() },
    merchantMembership: { findFirst: jest.fn() },
    product: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  const prismaMock = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $transaction: jest.fn(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
    authSession: {
      findUnique: jest.fn(),
    },
    storeMembership: {
      findFirst: jest.fn(),
    },
    merchantMembership: {
      findFirst: jest.fn(),
    },
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET =
      'cartiva-e2e-test-secret-at-least-32-characters-long';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(RedisService)
      .useValue({ ping: jest.fn().mockResolvedValue(true) })
      .overrideProvider(AuthRateLimitGuard)
      .useValue({ canActivate: jest.fn().mockResolvedValue(true) })
      .compile();

    app = moduleRef.createNestApplication();

    app.setGlobalPrefix('api/v1');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();

    jwtService = app.get(JwtService);

    accessToken = await jwtService.signAsync({
      sub: USER_ID,
      sid: SESSION_ID,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();

    prismaMock.authSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: USER_ID,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      user: {
        email: 'e2e@example.com',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    tx.storeMembership.findFirst.mockResolvedValue({
      id: '55555555-5555-4555-8555-555555555555',
      storeId: STORE_ID,
      role: 'OWNER',
      permissions: [],
      store: {
        merchantId: '66666666-6666-4666-8666-666666666666',
      },
    });

    tx.merchantMembership.findFirst.mockResolvedValue({ id: '99999999-9999-4999-8999-999999999999' });

    tx.$queryRaw.mockResolvedValue([]);
    tx.product.create.mockResolvedValue(mockProduct);
    tx.product.findMany.mockResolvedValue([mockProduct]);
    tx.product.findFirst.mockResolvedValue(null);
  });

  afterAll(async () => {
    await app?.close();
  });

  // ==========================================
  // POST /api/v1/products
  // ==========================================

  describe('POST /api/v1/products', () => {
    it('creates a product for an authenticated store member', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({
          name: 'Test Product',
          slug: 'test-product',
          description: 'E2E test product',
        });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('Test Product');
      expect(tx.product.create).toHaveBeenCalledTimes(1);
    });

    it('rejects a request without authentication', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('x-store-id', STORE_ID)
        .send({
          name: 'Test Product',
          slug: 'test-product',
        });

      expect(response.status).toBe(401);
      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('rejects a request without a store ID', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Test Product',
          slug: 'test-product',
        });

      expect(response.status).toBe(400);
      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('rejects a user without active store membership', async () => {
      tx.storeMembership.findFirst.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({
          name: 'Test Product',
          slug: 'test-product',
        });

      expect(response.status).toBe(403);
      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('rejects a user from Store A when requesting Store B', async () => {
      prismaMock.storeMembership.findFirst.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_B_ID)
        .send({
          name: 'Unauthorized Product',
          slug: 'unauthorized-product',
        });

      expect(response.status).toBe(403);

      expect(tx.storeMembership.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            storeId: STORE_B_ID,
            userId: USER_ID,
            status: 'ACTIVE',
          },
        }),
      );

      expect(tx.product.create).not.toHaveBeenCalled();
    });


    it('rejects a staff member without product management permission', async () => {
      tx.storeMembership.findFirst.mockResolvedValue({
        id: '55555555-5555-4555-8555-555555555555',
        storeId: STORE_ID,
        role: 'STAFF',
        permissions: [],
        store: { merchantId: '66666666-6666-4666-8666-666666666666' },
      });

      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({ name: 'Staff Product', slug: 'staff-product' });

      expect(response.status).toBe(403);
      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('allows a staff member with products.manage permission to create a product', async () => {
      prismaMock.storeMembership.findFirst.mockResolvedValue({
        id: '55555555-5555-4555-8555-555555555555',
        storeId: STORE_ID,
        role: 'STAFF',
        permissions: ['products.manage'],
        store: { merchantId: '66666666-6666-4666-8666-666666666666' },
      });

      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({ name: 'Staff Product', slug: 'staff-product' });

      expect(response.status).toBe(201);
      expect(tx.product.create).toHaveBeenCalledTimes(1);
    });

    it('rejects a store member whose merchant membership is inactive', async () => {
      tx.merchantMembership.findFirst.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({ name: 'Unauthorized Product', slug: 'unauthorized-product' });

      expect(response.status).toBe(403);
      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('rejects a client-supplied storeId', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({
          name: 'Injected Store Product',
          slug: 'injected-store-product',
          storeId: STORE_B_ID,
        });

      expect(response.status).toBe(400);
      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('rejects invalid product data', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID)
        .send({
          name: 'Invalid Product',
          slug: 'INVALID SLUG',
          unexpectedField: true,
        });

      expect(response.status).toBe(400);
      expect(tx.product.create).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // GET /api/v1/products
  // ==========================================

  describe('GET /api/v1/products', () => {
    it('rejects a staff member without products.view permission', async () => {
      prismaMock.storeMembership.findFirst.mockResolvedValue({
        id: '55555555-5555-4555-8555-555555555555',
        storeId: STORE_ID,
        role: 'STAFF',
        permissions: ['products.manage'],
        store: { merchantId: '66666666-6666-4666-8666-666666666666' },
      });

      const response = await request(app.getHttpServer())
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID);

      expect(response.status).toBe(403);
      expect(tx.product.findMany).not.toHaveBeenCalled();
    });

    it('returns products scoped to the current store', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID);

      expect(response.status).toBe(200);

      expect(tx.product.findMany).toHaveBeenCalledWith({
        where: { storeId: STORE_ID },
        include: { variants: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      expect(
        response.body.every(
          (product: { storeId: string }) => product.storeId === STORE_ID,
        ),
      ).toBe(true);
    });
  });

  // ==========================================
  // GET /api/v1/products/:id
  // ==========================================

  describe('GET /api/v1/products/:id', () => {
    it('returns 404 when the product is not found in the current store', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/products/${PRODUCT_ID}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID);

      expect(response.status).toBe(404);

      expect(tx.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: PRODUCT_ID,
          storeId: STORE_ID,
        },
        include: { variants: true },
      });
    });

    it('does not expose a product belonging to Store B', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/products/${PRODUCT_B_ID}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-store-id', STORE_ID);

      expect(response.status).toBe(404);

      expect(tx.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: PRODUCT_B_ID,
          storeId: STORE_ID,
        },
        include: { variants: true },
      });
    });
  });
});
