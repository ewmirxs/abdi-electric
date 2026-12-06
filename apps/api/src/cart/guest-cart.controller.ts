import {
  Body, Controller, Delete, ForbiddenException, Get, HttpCode, Param, Patch, Post, Req, Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { AddCartItemDto, UpdateCartItemDto } from './cart.dto';
import { CartService } from './cart.service';

const COOKIE_NAME = 'abdi_electric_guest_cart';
const COOKIE_MAX_AGE = 30 * 86400;

@ApiTags('Guest cart')
@Controller('cart/guest')
export class GuestCartController {
  constructor(private readonly cart: CartService) {}

  private assertOrigin(req: Request) {
    const origin = req.headers.origin;
    const allowed = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',').map((value) => value.trim());
    if (origin && !allowed.includes(origin)) throw new ForbiddenException('Origin not allowed');
  }

  private readToken(req: Request) {
    const cookie = req.headers.cookie ?? '';
    const pair = cookie.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(`${COOKIE_NAME}=`));
    if (!pair) return null;
    try {
      const value = decodeURIComponent(pair.slice(COOKIE_NAME.length + 1));
      return /^[A-Za-z0-9_-]{40,64}$/.test(value) ? value : null;
    } catch { return null; }
  }

  private async tokenHash(req: Request, res: Response) {
    let token = this.readToken(req);
    if (!token) {
      token = randomBytes(32).toString('base64url');
      const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
      res.append('Set-Cookie',
        `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/api/v1/cart/guest; Max-Age=${COOKIE_MAX_AGE}${secure}`);
    }
    this.assertOrigin(req);
    return createHash('sha256').update(token).digest('hex');
  }

  @Get()
  async get(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.cart.getGuest(await this.tokenHash(req, res));
  }

  @Post('items')
  @HttpCode(200)
  async add(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() dto: AddCartItemDto) {
    return this.cart.addGuest(await this.tokenHash(req, res), dto.variantId, dto.quantity);
  }

  @Patch('items/:variantId')
  async update(@Req() req: Request, @Res({ passthrough: true }) res: Response,
    @Param('variantId') variantId: string, @Body() dto: UpdateCartItemDto) {
    return this.cart.setGuestQuantity(await this.tokenHash(req, res), variantId, dto.quantity);
  }

  @Delete('items/:variantId')
  @HttpCode(200)
  async remove(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('variantId') variantId: string) {
    return this.cart.removeGuestItem(await this.tokenHash(req, res), variantId);
  }

  @Delete()
  @HttpCode(200)
  async clear(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.cart.clearGuest(await this.tokenHash(req, res));
  }
}
