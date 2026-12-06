import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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

        const currentCart = await tx.cart.upsert({
          where: { userId },
          update: {},
          create: { userId },
          select: { id: true },
        });
        const key = {
          cartId_variantId: { cartId: currentCart.id, variantId },
        };
        const existing = await tx.cartItem.findUnique({ where: key });
        if (existing && existing.quantity + quantity > 99) {
          throw new BadRequestException('A cart line cannot exceed 99 units');
        }
        await tx.cartItem.upsert({
          where: key,
          create: { cartId: currentCart.id, variantId, quantity },
          update: { quantity: { increment: quantity } },
        });
        return tx.cart.findUnique({
          where: { id: currentCart.id },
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
    const cart = await this.prisma.cart.findUnique({ where: { userId }, select: { id: true } });
    if (!cart) throw new NotFoundException('Cart item not found');
    const result = await this.prisma.cartItem.updateMany({
      where: { cartId: cart.id, variantId },
      data: { quantity },
    });
    if (result.count !== 1) throw new NotFoundException('Cart item not found');
    return this.get(userId);
  }

  async remove(userId: string, variantId: string) {
    const cart = await this.prisma.cart.findUnique({ where: { userId }, select: { id: true } });
    if (cart) {
      await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id, variantId },
      });
    }
    return this.get(userId);
  }

  async clear(userId: string) {
    const cart = await this.prisma.cart.findUnique({ where: { userId }, select: { id: true } });
    if (cart) {
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    return this.get(userId);
  }

  private assertQuantity(quantity: number) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new BadRequestException('Quantity must be an integer between 1 and 99');
    }
  }
}
