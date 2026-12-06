import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { CheckoutAddressDto } from './checkout.dto';
import { CheckoutService } from './checkout.service';

type AuthenticatedRequest = Request & { user?: { id: string } };

@ApiTags('Checkout')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post('preview')
  preview(@Req() req: AuthenticatedRequest, @Body() dto: CheckoutAddressDto) {
    return this.checkout.preview(req.user!.id, dto.addressId);
  }

  @Post('shipping-rates')
  shippingRates(@Req() req: AuthenticatedRequest, @Body() dto: CheckoutAddressDto) {
    return this.checkout.shippingRates(req.user!.id, dto.addressId);
  }
}
