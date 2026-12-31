import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { StoreContext } from '../tenancy/guards/store-membership.guard';
import { StoreScopedPrismaService } from '../tenancy/services/store-scoped-prisma.service';
import { CreateProductDto } from './dto/create-product.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly storePrisma: StoreScopedPrismaService,
  ) {}

  async create(store: StoreContext, dto: CreateProductDto) {
    try {
      return await this.storePrisma.run(store, (tx) =>
        tx.product.create({
          data: {
            storeId: store.storeId,
            name: dto.name,
            slug: dto.slug,
            description: dto.description,
            variants: dto.variants?.length
              ? {
                  create: dto.variants.map((variant) => ({
                    storeId: store.storeId,
                    sku: variant.sku,
                    barcode: variant.barcode,
                    priceAmount: new Prisma.Decimal(variant.priceAmount),
                    compareAtAmount: variant.compareAtAmount
                      ? new Prisma.Decimal(variant.compareAtAmount)
                      : undefined,
                    costAmount: variant.costAmount
                      ? new Prisma.Decimal(variant.costAmount)
                      : undefined,
                    currency: variant.currency,
                    attributes: (variant.attributes ?? {}) as Prisma.InputJsonValue,
                  })),
                }
              : undefined,
          },
          include: { variants: true },
        }),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A product slug or variant SKU already exists in this store.',
        );
      }
      throw error;
    }
  }

  async list(store: StoreContext) {
    return this.storePrisma.run(store, (tx) =>
      tx.product.findMany({
        where: { storeId: store.storeId },
        include: { variants: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  async findOne(store: StoreContext, productId: string) {
    const product = await this.storePrisma.run(store, (tx) =>
      tx.product.findFirst({
        where: { id: productId, storeId: store.storeId },
        include: { variants: true },
      }),
    );

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }
}
