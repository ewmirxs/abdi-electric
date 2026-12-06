import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AddCartItemDto, UpdateCartItemDto } from './cart.dto';
import { CartService } from './cart.service';

type AuthenticatedRequest = Request & { user?: { id: string } };

@ApiTags('Cart')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  get(@Req() req: AuthenticatedRequest) {
    return this.cart.get(req.user!.id);
  }

  @Post('items')
  @HttpCode(200)
  add(@Req() req: AuthenticatedRequest, @Body() dto: AddCartItemDto) {
    return this.cart.add(req.user!.id, dto.variantId, dto.quantity);
  }

  @Patch('items/:variantId')
  update(
    @Req() req: AuthenticatedRequest,
    @Param('variantId') variantId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cart.setQuantity(req.user!.id, variantId, dto.quantity);
  }

  @Delete('items/:variantId')
  @HttpCode(200)
  remove(@Req() req: AuthenticatedRequest, @Param('variantId') variantId: string) {
    return this.cart.remove(req.user!.id, variantId);
  }

  @Delete()
  @HttpCode(200)
  clear(@Req() req: AuthenticatedRequest) {
    return this.cart.clear(req.user!.id);
  }
}
