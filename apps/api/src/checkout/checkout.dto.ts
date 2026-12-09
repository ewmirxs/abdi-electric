import { IsString, MinLength, MaxLength, Matches } from 'class-validator';

export class CheckoutAddressDto {
  @IsString()
  @MinLength(1)
  addressId!: string;
}

export class PlaceOrderDto {
  @IsString()
  @MinLength(1)
  addressId!: string;

  @IsString()
  @MinLength(1)
  shippingServiceCode!: string;

  @IsString()
  @MinLength(16)
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9._:-]{16,128}$/)
  idempotencyKey!: string;
}
