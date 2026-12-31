import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { StoreContext } from '../tenancy/guards/store-membership.guard';
import { StoreScopedPrismaService } from '../tenancy/services/store-scoped-prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const store: StoreContext = {
    storeId: 'store-1',
    merchantId: 'merchant-1',
    membershipId: 'membership-1',
    role: 'OWNER',
  };
  const tx = {
    product: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  const scoped = {
    run: jest.fn(async (_store: StoreContext, operation: (client: typeof tx) => unknown) =>
      operation(tx),
    ),
  };
  let service: ProductsService;

  beforeEach(() => {
    jest.clearAllMocks();
    scoped.run.mockImplementation(async (_store, operation) => operation(tx));
    service = new ProductsService(scoped as unknown as StoreScopedPrismaService);
  });

  it('creates a product and its variants under the trusted store id', async () => {
    const dto: CreateProductDto = {
      name: 'Classic Shirt',
      slug: 'classic-shirt',
      variants: [{
        sku: 'SHIRT-BLK-M',
        priceAmount: '25.5000',
        currency: 'USD',
      }],
    };
    const created = { id: 'product-1', storeId: store.storeId, variants: [] };
    tx.product.create.mockResolvedValue(created);

    await expect(service.create(store, dto)).resolves.toEqual(created);
    expect(scoped.run).toHaveBeenCalledWith(store, expect.any(Function));
    const args = tx.product.create.mock.calls[0][0];
    expect(args.data.storeId).toBe(store.storeId);
    expect(args.data.variants.create[0]).toEqual(expect.objectContaining({
      storeId: store.storeId,
      sku: 'SHIRT-BLK-M',
      currency: 'USD',
    }));
    expect(args.include).toEqual({ variants: true });
  });

  it('lists products with an explicit store filter inside the RLS transaction', async () => {
    tx.product.findMany.mockResolvedValue([]);
    await expect(service.list(store)).resolves.toEqual([]);

    expect(scoped.run).toHaveBeenCalledWith(store, expect.any(Function));
    expect(tx.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { storeId: store.storeId },
      include: { variants: true },
      take: 100,
    }));
  });

  it('finds a product only when both its id and store id match', async () => {
    const product = { id: 'product-1', storeId: store.storeId, variants: [] };
    tx.product.findFirst.mockResolvedValue(product);

    await expect(service.findOne(store, 'product-1')).resolves.toEqual(product);
    expect(tx.product.findFirst).toHaveBeenCalledWith({
      where: { id: 'product-1', storeId: store.storeId },
      include: { variants: true },
    });
  });

  it('returns not found for a product outside the current store', async () => {
    tx.product.findFirst.mockResolvedValue(null);

    await expect(service.findOne(store, 'product-from-another-store'))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps duplicate product slugs or variant SKUs to a conflict', async () => {
    const duplicate = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );
    tx.product.create.mockRejectedValue(duplicate);

    await expect(service.create(store, {
      name: 'Duplicate',
      slug: 'duplicate',
    })).rejects.toBeInstanceOf(ConflictException);
  });
});
