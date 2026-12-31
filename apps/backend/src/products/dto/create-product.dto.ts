import {
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductVariantDto {
  @IsString()
  @MaxLength(100)
  sku!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  barcode?: string;

  @Matches(/^\\d+(\\.\\d{1,4})?$/)
  priceAmount!: string;

  @IsOptional()
  @Matches(/^\\d+(\\.\\d{1,4})?$/)
  compareAtAmount?: string;

  @IsOptional()
  @Matches(/^\\d+(\\.\\d{1,4})?$/)
  costAmount?: string;

  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;
}

export class CreateProductDto {
  @IsString()
  @MaxLength(240)
  name!: string;

  @IsString()
  @MaxLength(240)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variants?: CreateProductVariantDto[];
}
