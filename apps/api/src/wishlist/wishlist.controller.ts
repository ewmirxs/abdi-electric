import { Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { WishlistService } from './wishlist.service';

type AuthenticatedRequest = Request & { user?: { id: string } };

@ApiTags('Wishlist')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.wishlist.list(req.user!.id);
  }

  @Post(':productId')
  add(@Req() req: AuthenticatedRequest, @Param('productId') productId: string) {
    return this.wishlist.add(req.user!.id, productId);
  }

  @Delete(':productId')
  remove(@Req() req: AuthenticatedRequest, @Param('productId') productId: string) {
    return this.wishlist.remove(req.user!.id, productId);
  }
}
