import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminOrdersService } from './admin-orders.service';
import { UpdateAdminOrderStatusDto } from './admin-order-status.dto';
type AuthenticatedRequest = Request & { user?: { id: string } };

@ApiTags('Admin orders')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

  @Get()
  list(@Query('status') status?: string) {
    return this.orders.list(status);
  }

  @Get(':number')
  get(@Param('number') number: string) {
    return this.orders.get(number);
  }

  @Patch(':number/status')
  updateStatus(
    @Param('number') number: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateAdminOrderStatusDto,
  ) {
    return this.orders.transition(number, req.user!.id, dto);
  }
}
