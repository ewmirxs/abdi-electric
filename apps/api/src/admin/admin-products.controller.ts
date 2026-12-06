import {
  Body, Controller, Get, HttpCode, Param, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CreateAdminProductDto, UpdateAdminProductDto, UpdateInventoryDto,
} from './admin-products.dto';
import { AdminProductsService } from './admin-products.service';

type AdminRequest = Request & { user?: { id: string } };

@ApiTags('Admin products')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: AdminProductsService) {}

  @Get('brands')
  brands() {
    return this.products.brands();
  }

  @Get('categories')
  categories() {
    return this.products.categories();
  }

  @Get()
  list() {
    return this.products.list();
  }

  @Post()
  create(@Req() req: AdminRequest, @Body() dto: CreateAdminProductDto) {
    return this.products.create(req.user!.id, dto);
  }

  @Patch(':productId')
  update(@Req() req: AdminRequest, @Param('productId') productId: string, @Body() dto: UpdateAdminProductDto) {
    return this.products.update(req.user!.id, productId, dto);
  }

  @Post(':productId/publish')
  @HttpCode(200)
  publish(@Req() req: AdminRequest, @Param('productId') productId: string) {
    return this.products.setStatus(req.user!.id, productId, 'PUBLISHED');
  }

  @Post(':productId/draft')
  @HttpCode(200)
  draft(@Req() req: AdminRequest, @Param('productId') productId: string) {
    return this.products.setStatus(req.user!.id, productId, 'DRAFT');
  }

  @Patch(':productId/variants/:variantId/inventory')
  updateInventory(
    @Req() req: AdminRequest,
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
    @Body() dto: UpdateInventoryDto,
  ) {
    return this.products.setInventory(req.user!.id, productId, variantId, dto);
  }
}
