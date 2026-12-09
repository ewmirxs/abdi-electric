import { IsIn, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class UpdateAdminOrderStatusDto {
  @IsIn(['PROCESSING', 'SHIPPED', 'DELIVERED'])
  status!: 'PROCESSING' | 'SHIPPED' | 'DELIVERED';

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  carrier?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  trackingNumber?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  trackingUrl?: string;
}
