import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';

type MovementKind = 'RESERVATION' | 'RELEASE' | 'SALE';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  private validateOperation(quantity: number, reference: string, label: string) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RangeError(label + ' quantity must be a positive integer');
    }
    if (typeof reference !== 'string' || !reference.trim()) {
      throw new RangeError('Inventory movement reference is required');
    }
    return reference.trim();
  }

  private key(variantId: string, type: MovementKind, reference: string) {
    return variantId + ':' + type + ':' + reference;
  }

  private async lockInventory(tx: Prisma.TransactionClient, variantId: string) {
    const inventory = await tx.inventory.findUnique({
      where: { variantId },
      select: { id: true },
    });
    if (!inventory) throw new NotFoundException('Inventory record not found');
    await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Inventory" WHERE "id" = ${inventory.id} FOR UPDATE`;
    return inventory;
  }

  private async movement(tx: Prisma.TransactionClient, variantId: string, type: MovementKind, reference: string) {
    return tx.inventoryMovement.findUnique({
      where: { idempotencyKey: this.key(variantId, type, reference) },
      select: { quantity: true },
    });
  }

  /**
   * Reserve stock inside a caller-owned transaction.
   * This lets checkout atomically persist the order, every reservation and cart changes.
   * Callers reserving multiple SKUs must process them in stable variantId order.
   */
  async reserveInTransaction(tx: Prisma.TransactionClient, variantId: string, quantity: number, reference: string) {
    const operationRef = this.validateOperation(quantity, reference, 'Reservation');
    const inventory = await this.lockInventory(tx, variantId);
    const existing = await this.movement(tx, variantId, 'RESERVATION', operationRef);
    const released = await this.movement(tx, variantId, 'RELEASE', operationRef);
    const committed = await this.movement(tx, variantId, 'SALE', operationRef);
    if (existing) {
      if (existing.quantity !== quantity || released || committed) {
        throw new ConflictException('Reservation reference has already been used');
      }
      return { variantId, reserved: quantity, idempotent: true };
    }
    if (released || committed) throw new ConflictException('Reservation reference has already been finalized');

    const rows = await tx.$queryRaw<Array<{ id: string }>>`UPDATE "Inventory" SET "reserved" = "reserved" + ${quantity}, "updatedAt" = NOW() WHERE "id" = ${inventory.id} AND "quantity" - "reserved" >= ${quantity} RETURNING "id"`;
    if (!rows.length) throw new ConflictException('Insufficient available inventory');
    await tx.inventoryMovement.create({
      data: {
        inventoryId: inventory.id, type: 'RESERVATION', quantity, reference: operationRef,
        idempotencyKey: this.key(variantId, 'RESERVATION', operationRef),
      },
    });
    return { variantId, reserved: quantity, idempotent: false };
  }

  async releaseInTransaction(tx: Prisma.TransactionClient, variantId: string, quantity: number, reference: string) {
    const operationRef = this.validateOperation(quantity, reference, 'Release');
    const inventory = await this.lockInventory(tx, variantId);
    const reservation = await this.movement(tx, variantId, 'RESERVATION', operationRef);
    if (!reservation || reservation.quantity !== quantity) {
      throw new ConflictException('Matching reservation does not exist');
    }
    const released = await this.movement(tx, variantId, 'RELEASE', operationRef);
    const committed = await this.movement(tx, variantId, 'SALE', operationRef);
    if (committed) throw new ConflictException('Committed reservation cannot be released');
    if (released) {
      if (released.quantity !== -quantity) throw new ConflictException('Release reference has a different quantity');
      return { variantId, released: quantity, idempotent: true };
    }

    const rows = await tx.$queryRaw<Array<{ id: string }>>`UPDATE "Inventory" SET "reserved" = "reserved" - ${quantity}, "updatedAt" = NOW() WHERE "id" = ${inventory.id} AND "reserved" >= ${quantity} RETURNING "id"`;
    if (!rows.length) throw new ConflictException('Reservation cannot be released');
    await tx.inventoryMovement.create({
      data: {
        inventoryId: inventory.id, type: 'RELEASE', quantity: -quantity, reference: operationRef,
        idempotencyKey: this.key(variantId, 'RELEASE', operationRef),
      },
    });
    return { variantId, released: quantity, idempotent: false };
  }

  async commitInTransaction(tx: Prisma.TransactionClient, variantId: string, quantity: number, reference: string) {
    const operationRef = this.validateOperation(quantity, reference, 'Commit');
    const inventory = await this.lockInventory(tx, variantId);
    const reservation = await this.movement(tx, variantId, 'RESERVATION', operationRef);
    if (!reservation || reservation.quantity !== quantity) {
      throw new ConflictException('Matching reservation does not exist');
    }
    const released = await this.movement(tx, variantId, 'RELEASE', operationRef);
    const committed = await this.movement(tx, variantId, 'SALE', operationRef);
    if (released) throw new ConflictException('Released reservation cannot be committed');
    if (committed) {
      if (committed.quantity !== -quantity) throw new ConflictException('Commit reference has a different quantity');
      return { variantId, committed: quantity, idempotent: true };
    }

    const rows = await tx.$queryRaw<Array<{ id: string }>>`UPDATE "Inventory" SET "quantity" = "quantity" - ${quantity}, "reserved" = "reserved" - ${quantity}, "updatedAt" = NOW() WHERE "id" = ${inventory.id} AND "reserved" >= ${quantity} AND "quantity" >= ${quantity} RETURNING "id"`;
    if (!rows.length) throw new ConflictException('Reservation cannot be committed');
    await tx.inventoryMovement.create({
      data: {
        inventoryId: inventory.id, type: 'SALE', quantity: -quantity, reference: operationRef,
        idempotencyKey: this.key(variantId, 'SALE', operationRef),
      },
    });
    return { variantId, committed: quantity, idempotent: false };
  }

  async reserve(variantId: string, quantity: number, reference: string) {
    return this.prisma.$transaction((tx) => this.reserveInTransaction(tx, variantId, quantity, reference));
  }

  async release(variantId: string, quantity: number, reference: string) {
    return this.prisma.$transaction((tx) => this.releaseInTransaction(tx, variantId, quantity, reference));
  }

  async commit(variantId: string, quantity: number, reference: string) {
    return this.prisma.$transaction((tx) => this.commitInTransaction(tx, variantId, quantity, reference));
  }
}
