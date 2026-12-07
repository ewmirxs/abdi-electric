import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import type { CreateAddressDto, UpdateAddressDto } from './address.dto';

@Injectable()
export class AddressService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true, label: true, recipient: true, line1: true, line2: true,
        city: true, region: true, postalCode: true, countryCode: true,
        phone: true, isDefault: true,
      },
    });
  }

  private async lockCustomer(tx: Prisma.TransactionClient, userId: string) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>\`SELECT "id" FROM "User" WHERE "id" = \${userId} FOR UPDATE\`;
    if (!rows.length) throw new NotFoundException('Customer not found');
  }

  async create(userId: string, input: CreateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockCustomer(tx, userId);
      const count = await tx.address.count({ where: { userId } });
      const isDefault = count === 0 || input.isDefault === true;
      if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.create({
        data: {
          ...input,
          userId,
          countryCode: input.countryCode.toUpperCase(),
          isDefault,
        },
        select: {
          id: true, label: true, recipient: true, line1: true, line2: true,
          city: true, region: true, postalCode: true, countryCode: true,
          phone: true, isDefault: true,
        },
      });
    });
  }

  async update(userId: string, id: string, input: UpdateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockCustomer(tx, userId);
      const current = await tx.address.findFirst({ where: { id, userId } });
      if (!current) throw new NotFoundException('Address not found');
      const usedByOrder = await tx.order.count({ where: { shippingAddressId: id } });
      const detailFields = ['label', 'recipient', 'line1', 'line2', 'city', 'region', 'postalCode', 'countryCode', 'phone'] as const;
      const changesAddressDetails = detailFields.some((field) => input[field] !== undefined);
      if (usedByOrder > 0 && changesAddressDetails) {
        throw new ConflictException('This address is attached to an order. Create a new address instead of editing its details.');
      }
      if (input.isDefault === false && current.isDefault) {
        throw new BadRequestException('Choose another default address before clearing this one.');
      }
      if (input.isDefault === true) {
        await tx.address.updateMany({ where: { userId, id: { not: id } }, data: { isDefault: false } });
      }
      return tx.address.update({
        where: { id },
        data: {
          ...input,
          ...(input.countryCode ? { countryCode: input.countryCode.toUpperCase() } : {}),
        },
        select: {
          id: true, label: true, recipient: true, line1: true, line2: true,
          city: true, region: true, postalCode: true, countryCode: true,
          phone: true, isDefault: true,
        },
      });
    });
  }

  async remove(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockCustomer(tx, userId);
      const current = await tx.address.findFirst({ where: { id, userId } });
      if (!current) throw new NotFoundException('Address not found');
      const usedByOrder = await tx.order.count({ where: { shippingAddressId: id } });
      if (usedByOrder > 0) {
        throw new ConflictException('This address is attached to an order and cannot be deleted.');
      }
      await tx.address.delete({ where: { id } });
      if (current.isDefault) {
        const next = await tx.address.findFirst({
          where: { userId }, orderBy: { createdAt: 'desc' }, select: { id: true },
        });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
      return { success: true };
    });
  }
}
