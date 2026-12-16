import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      variant: {
        include: {
          product: {
            include: {
              brand: { select: { name: true } },
              images: {
                orderBy: { position: 'asc' as const },
                take: 1,
                select: { url: true, alt: true },
              },
            },
          },
          inventory: { select: { quantity: true, reserved: true } },
        },
      },
    },
  },
};

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private present(cart: any) {
    const items = cart.items.map((item: any) => {
      const variant = item.variant;
      const available = variant.inventory
        ? Math.max(variant.inventory.quantity - variant.inventory.reserved, 0)
        : null;
      return {
        id: item.id,
        variantId: variant.id,
        quantity: item.quantity,
        unitPrice: variant.price,
        currency: variant.currency,
        lineTotal: variant.price * item.quantity,
        variant: {
          id: variant.id,
          sku: variant.sku,
          title: variant.title,
          isActive: variant.isActive,
          inventory: available === null ? null : { available },
          product: {
            id: variant.product.id,
            name: variant.product.name,
            slug: variant.product.slug,
            brand: variant.product.brand,
            image: variant.product.images[0] ?? null,
          },
        },
      };
    });
    const subtotalByCurrency: Record<string, number> = {};
    for (const item of items) {
      subtotalByCurrency[item.currency] =
        (subtotalByCurrency[item.currency] ?? 0) + item.lineTotal;
    }
    return {
      id: cart.id,
      items,
      itemCount: items.reduce((sum: number, item: any) => sum + item.quantity, 0),
      subtotalByCurrency,
      updatedAt: cart.updatedAt,
    };
  }

  private async lockCart(tx: Prisma.TransactionClient, userId: string) {
    const cart = await tx.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      select: { id: true },
    });
    await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "id" = ${cart.id} FOR UPDATE`;
    return cart.id as string;
  }

  async get(userId: string) {
    const cart = await this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: cartInclude,
    });
    return this.present(cart);
  }

  async add(userId: string, variantId: string, quantity: number) {
    this.assertQuantity(quantity);
    try {
      const cart = await this.prisma.$transaction(async (tx) => {
        const variant = await tx.productVariant.findFirst({
          where: {
            id: variantId,
            isActive: true,
            product: { status: 'PUBLISHED' },
          },
          select: { id: true },
        });
        if (!variant) throw new NotFoundException('Product variant not found');

        const currentCartId = await this.lockCart(tx, userId);
        const key = {
          cartId_variantId: { cartId: currentCartId, variantId },
        };
        const existing = await tx.cartItem.findUnique({ where: key });
        if (existing && existing.quantity + quantity > 99) {
          throw new BadRequestException('A cart line cannot exceed 99 units');
        }
        await tx.cartItem.upsert({
          where: key,
          create: { cartId: currentCartId, variantId, quantity },
          update: { quantity: { increment: quantity } },
        });
        return tx.cart.findUnique({
          where: { id: currentCartId },
          include: cartInclude,
        });
      });
      if (!cart) throw new NotFoundException('Cart not found');
      return this.present(cart);
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) {
        throw error;
      }
      // The database CHECK constraint is the final guard against concurrent increments above 99.
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2004') {
        throw new BadRequestException('A cart line cannot exceed 99 units');
      }
      throw error;
    }
  }

  async setQuantity(userId: string, variantId: string, quantity: number) {
    this.assertQuantity(quantity);
    await this.prisma.$transaction(async (tx) => {
      const cartId = await this.lockCart(tx, userId);
      const result = await tx.cartItem.updateMany({
        where: { cartId, variantId },
        data: { quantity },
      });
      if (result.count !== 1) throw new NotFoundException('Cart item not found');
    });
    return this.get(userId);
  }

  async remove(userId: string, variantId: string) {
    await this.prisma.$transaction(async (tx) => {
      const cartId = await this.lockCart(tx, userId);
      await tx.cartItem.deleteMany({ where: { cartId, variantId } });
    });
    return this.get(userId);
  }

  async clear(userId: string) {
    await this.prisma.$transaction(async (tx) => {
      const cartId = await this.lockCart(tx, userId);
      await tx.cartItem.deleteMany({ where: { cartId } });
    });
    return this.get(userId);
  }


  private async ensureGuestCart(tokenHash: string) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 86400_000);
    const existing = await this.prisma.guestCart.findUnique({
      where: { tokenHash },
      select: { id: true, expiresAt: true },
    });
    if (existing && existing.expiresAt <= now) {
      // Delete expired contents before reusing the browser's still-present cookie.
      await this.prisma.guestCart.deleteMany({ where: { id: existing.id } });
    }
    // Upsert makes first access safe when multiple requests arrive before a cart exists.
    return this.prisma.guestCart.upsert({
      where: { tokenHash },
      update: { expiresAt },
      create: { tokenHash, expiresAt },
      select: { id: true },
    });
  }

  async getGuest(tokenHash: string) {
    const guest = await this.ensureGuestCart(tokenHash);
    const cart = await this.prisma.guestCart.findUnique({
      where: { id: guest.id },
      include: { items: { ...cartInclude.items } },
    });
    if (!cart) throw new NotFoundException('Guest cart not found');
    return this.present(cart);
  }

  async addGuest(tokenHash: string, variantId: string, quantity: number) {
    this.assertQuantity(quantity);
    const guest = await this.ensureGuestCart(tokenHash);
    await this.prisma.$transaction(async (tx) => {
      // Serialize guest-cart mutations so parallel increments cannot exceed the line limit.
      await tx.$queryRaw`SELECT "id" FROM "GuestCart" WHERE "id" = ${guest.id} FOR UPDATE`;
      const current = await tx.guestCart.findUnique({
        where: { id: guest.id },
        select: { expiresAt: true },
      });
      if (!current || current.expiresAt <= new Date()) {
        throw new NotFoundException('Guest cart expired');
      }
      const variant = await tx.productVariant.findFirst({
        where: { id: variantId, isActive: true, product: { status: 'PUBLISHED' } },
        select: { id: true },
      });
      if (!variant) throw new NotFoundException('Product variant not found');
      const key = { cartId_variantId: { cartId: guest.id, variantId } };
      const existing = await tx.guestCartItem.findUnique({ where: key });
      if (existing && existing.quantity + quantity > 99) {
        throw new BadRequestException('A cart line cannot exceed 99 units');
      }
      await tx.guestCartItem.upsert({
        where: key,
        create: { cartId: guest.id, variantId, quantity },
        update: { quantity: { increment: quantity } },
      });
    });
    return this.getGuest(tokenHash);
  }

  async setGuestQuantity(tokenHash: string, variantId: string, quantity: number) {
    this.assertQuantity(quantity);
    const cart = await this.prisma.guestCart.findUnique({ where: { tokenHash } });
    if (!cart || cart.expiresAt <= new Date()) throw new NotFoundException('Guest cart expired');
    const result = await this.prisma.guestCartItem.updateMany({
      where: { cartId: cart.id, variantId }, data: { quantity },
    });
    if (result.count !== 1) throw new NotFoundException('Cart item not found');
    return this.getGuest(tokenHash);
  }

  async removeGuestItem(tokenHash: string, variantId: string) {
    const cart = await this.prisma.guestCart.findUnique({ where: { tokenHash } });
    if (cart) await this.prisma.guestCartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    return this.getGuest(tokenHash);
  }

  async clearGuest(tokenHash: string) {
    const cart = await this.prisma.guestCart.findUnique({ where: { tokenHash } });
    if (cart) await this.prisma.guestCartItem.deleteMany({ where: { cartId: cart.id } });
    return this.getGuest(tokenHash);
  }

  async mergeGuestIntoUser(tokenHash: string | null | undefined, userId: string) {
    if (!tokenHash) return this.get(userId);
    await this.prisma.$transaction(async (tx) => {
      const guest = await tx.guestCart.findUnique({
        where: { tokenHash },
        include: { items: true },
      });
      if (!guest) return;
      if (guest.expiresAt <= new Date()) {
        await tx.guestCart.delete({ where: { id: guest.id } });
        return;
      }
      // Claim the guest cart before merging so parallel login requests cannot merge it twice.
      const claimed = await tx.guestCart.deleteMany({
        where: { id: guest.id, tokenHash },
      });
      if (claimed.count !== 1) return;
      const userCartId = await this.lockCart(tx, userId);
      for (const item of guest.items) {
        const validVariant = await tx.productVariant.findFirst({
          where: { id: item.variantId, isActive: true, product: { status: 'PUBLISHED' } },
          select: { id: true },
        });
        if (!validVariant) continue;
        const key = { cartId_variantId: { cartId: userCartId, variantId: item.variantId } };
        const existing = await tx.cartItem.findUnique({ where: key });
        const quantity = Math.min(99, item.quantity + (existing?.quantity ?? 0));
        await tx.cartItem.upsert({
          where: key,
          create: { cartId: userCartId, variantId: item.variantId, quantity },
          update: { quantity },
        });
      }
    });
    return this.get(userId);
  }

  private assertQuantity(quantity: number) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new BadRequestException('Quantity must be an integer between 1 and 99');
    }
  }
}
