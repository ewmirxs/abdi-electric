import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { CheckoutAddressDto, PlaceOrderDto } from './checkout.dto';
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

  @Post('orders')
  @HttpCode(201)
  placeOrder(@Req() req: AuthenticatedRequest, @Body() dto: PlaceOrderDto) {
    return this.checkout.placeOrder(req.user!.id, dto);
  }

  @Post('shipping-rates')
  shippingRates(@Req() req: AuthenticatedRequest, @Body() dto: CheckoutAddressDto) {
    return this.checkout.shippingRates(req.user!.id, dto.addressId);
  }
}
