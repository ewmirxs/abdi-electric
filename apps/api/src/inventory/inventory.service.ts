import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async reserve(variantId: string, quantity: number, reference: string) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new RangeError('Reservation quantity must be a positive integer');
    return this.prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`UPDATE "Inventory" SET "reserved" = "reserved" + ${quantity}, "updatedAt" = NOW() WHERE "variantId" = ${variantId} AND "quantity" - "reserved" >= ${quantity} RETURNING "id"`;
      if (!rows.length) {
        const exists = await tx.inventory.findUnique({ where: { variantId }, select: { id: true } });
        if (!exists) throw new NotFoundException('Inventory record not found');
        throw new ConflictException('Insufficient available inventory');
      }
      await tx.inventoryMovement.create({ data: { inventoryId: rows[0].id, type: 'RESERVATION', quantity, reference } });
      return { variantId, reserved: quantity };
    });
  }

  async release(variantId: string, quantity: number, reference: string) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new RangeError('Release quantity must be a positive integer');
    return this.prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`UPDATE "Inventory" SET "reserved" = "reserved" - ${quantity}, "updatedAt" = NOW() WHERE "variantId" = ${variantId} AND "reserved" >= ${quantity} RETURNING "id"`;
      if (!rows.length) throw new ConflictException('Reservation does not exist or has already been released');
      await tx.inventoryMovement.create({ data: { inventoryId: rows[0].id, type: 'RELEASE', quantity: -quantity, reference } });
      return { variantId, released: quantity };
    });
  }

  async commit(variantId: string, quantity: number, reference: string) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new RangeError('Commit quantity must be a positive integer');
    return this.prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`UPDATE "Inventory" SET "quantity" = "quantity" - ${quantity}, "reserved" = "reserved" - ${quantity}, "updatedAt" = NOW() WHERE "variantId" = ${variantId} AND "reserved" >= ${quantity} AND "quantity" >= ${quantity} RETURNING "id"`;
      if (!rows.length) throw new ConflictException('Reservation cannot be committed');
      await tx.inventoryMovement.create({ data: { inventoryId: rows[0].id, type: 'SALE', quantity: -quantity, reference } });
      return { variantId, committed: quantity };
    });
  }
}
