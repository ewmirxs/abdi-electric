import { Type } from 'class-transformer';
import {
  ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsInt, IsObject, IsOptional, IsString,
  IsUrl, Matches, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';

export class AdminProductImageDto {
  @IsUrl({ require_protocol: true, protocols: ['https'] }) @MaxLength(2048)
  url!: string;

  @IsString() @MaxLength(255)
  alt!: string;

  @IsOptional() @IsInt() @Min(0) @Max(1000)
  position?: number;
}

export class AdminProductVariantDto {
  @IsString() @MinLength(2) @MaxLength(100)
  sku!: string;

  @IsString() @MaxLength(120)
  title!: string;

  @IsObject()
  attributes!: Record<string, unknown>;

  @IsInt() @Min(0) @Max(Number.MAX_SAFE_INTEGER)
  price!: number;

  @IsInt() @Min(1) @Max(1_000_000)
  weightGrams!: number;

  @IsOptional() @IsString() @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsInt() @Min(0) @Max(1_000_000)
  quantity!: number;

  @IsOptional() @IsInt() @Min(0) @Max(1_000_000)
  lowStockThreshold?: number;

  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class CreateAdminProductDto {
  @IsString() @MinLength(2) @MaxLength(180)
  name!: string;

  @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(180)
  slug!: string;

  @IsString() @MinLength(5) @MaxLength(10000)
  description!: string;

  @IsOptional() @IsString()
  brandId?: string;

  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsString({ each: true })
  categoryIds?: string[];

  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => AdminProductImageDto)
  images?: AdminProductImageDto[];

  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => AdminProductVariantDto)
  variants!: AdminProductVariantDto[];
}

export class UpdateAdminProductDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(180)
  name?: string;

  @IsOptional() @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(180)
  slug?: string;

  @IsOptional() @IsString() @MinLength(5) @MaxLength(10000)
  description?: string;

  @IsOptional() @IsString()
  brandId?: string | null;

  @IsOptional() @IsArray() @ArrayUnique() @IsString({ each: true })
  categoryIds?: string[];
}

export class UpdateInventoryDto {
  @IsInt() @Min(0) @Max(1_000_000)
  quantity!: number;

  @IsOptional() @IsString() @MaxLength(255)
  note?: string;
}
