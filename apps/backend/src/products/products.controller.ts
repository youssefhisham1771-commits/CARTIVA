import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentStore } from '../tenancy/decorators/current-store.decorator';
import { RequireStorePermissions } from '../tenancy/decorators/require-store-permissions.decorator';
import {
  StoreContext,
  StoreMembershipGuard,
} from '../tenancy/guards/store-membership.guard';
import { StorePermissionsGuard } from '../tenancy/guards/store-permissions.guard';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductsService } from './products.service';

@Controller('products')
@UseGuards(JwtAuthGuard, StoreMembershipGuard, StorePermissionsGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @RequireStorePermissions('products.manage')
  create(
    @CurrentStore() store: StoreContext,
    @Body() dto: CreateProductDto,
  ) {
    return this.productsService.create(store, dto);
  }

  @Get()
  @RequireStorePermissions('products.view')
  list(@CurrentStore() store: StoreContext) {
    return this.productsService.list(store);
  }

  @Get(':id')
  @RequireStorePermissions('products.view')
  findOne(
    @CurrentStore() store: StoreContext,
    @Param('id', new ParseUUIDPipe()) productId: string,
  ) {
    return this.productsService.findOne(store, productId);
  }
}
