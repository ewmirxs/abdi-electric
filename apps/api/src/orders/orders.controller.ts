import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { OrdersService } from './orders.service';

type AuthenticatedRequest = Request & { user?: { id: string } };

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.orders.list(req.user!.id);
  }

  @Get(':number')
  get(@Req() req: AuthenticatedRequest, @Param('number') number: string) {
    return this.orders.get(req.user!.id, number);
  }
}
