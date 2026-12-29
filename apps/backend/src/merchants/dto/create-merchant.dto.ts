import {
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateMerchantDto {
  @IsString()
  @Length(2, 200)
  businessName!: string;

  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode!: string;

  @IsString()
  @Length(2, 200)
  storeName!: string;

  @IsString()
  @Length(3, 63)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  storeSlug!: string;

  @IsOptional()
  @IsString()
  @Length(2, 12)
  @Matches(/^[a-z]{2}(?:-[A-Z]{2})?$/)
  defaultLocale?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  defaultCurrency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
