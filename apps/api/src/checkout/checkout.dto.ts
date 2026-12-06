import { IsString, MinLength } from 'class-validator';

export class CheckoutAddressDto {
  @IsString()
  @MinLength(1)
  addressId!: string;
}
