import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateAddressDto {
  @IsOptional() @IsString() @MaxLength(40)
  label?: string;

  @IsString() @MinLength(2) @MaxLength(120)
  recipient!: string;

  @IsString() @MinLength(5) @MaxLength(255)
  line1!: string;

  @IsOptional() @IsString() @MaxLength(255)
  line2?: string;

  @IsString() @MinLength(2) @MaxLength(80)
  city!: string;

  @IsOptional() @IsString() @MaxLength(80)
  region?: string;

  @IsString() @Matches(/^[A-Za-z0-9 -]{3,20}$/)
  postalCode!: string;

  @IsString() @Matches(/^[A-Za-z]{2}$/)
  countryCode!: string;

  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @IsOptional() @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto) {}
