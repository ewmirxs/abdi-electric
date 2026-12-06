import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AddressService } from './address.service';
import { CreateAddressDto, UpdateAddressDto } from './address.dto';

type AuthenticatedRequest = Request & { user?: { id: string } };

@ApiTags('Addresses')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('addresses')
export class AddressController {
  constructor(private readonly addresses: AddressService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.addresses.list(req.user!.id);
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateAddressDto) {
    return this.addresses.create(req.user!.id, dto);
  }

  @Patch(':id')
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateAddressDto) {
    return this.addresses.update(req.user!.id, id, dto);
  }

  @Delete(':id')
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.addresses.remove(req.user!.id, id);
  }
}
