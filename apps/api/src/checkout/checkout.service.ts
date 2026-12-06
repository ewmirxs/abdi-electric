import {
  BadGatewayException, BadRequestException, ConflictException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { ShippingProvider, ShippingRate } from '../shipping/shipping-provider';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('SHIPPING_PROVIDER') private readonly shipping: ShippingProvider,
  ) {}

  private async context(userId: string, addressId: string) {
    const address = await this.prisma.address.findFirst({
      where: { id: addressId, userId },
      select: {
        id: true, label: true, recipient: true, line1: true, line2: true,
        city: true, region: true, postalCode: true, countryCode: true, phone: true,
      },
    });
    if (!address) throw new NotFoundException('Delivery address not found');

    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            variant: {
              include: {
                product: { select: { id: true, name: true, status: true } },
                inventory: { select: { quantity: true, reserved: true } },
              },
            },
          },
        },
      },
    });
    if (!cart?.items.length) throw new BadRequestException('Your cart is empty');

    const currencies = new Set<string>();
    let subtotal = 0;
    let totalWeightGrams = 0;
    const items = cart.items.map((item) => {
      const variant = item.variant;
      if (!variant.isActive || variant.product.status !== 'PUBLISHED') {
        throw new ConflictException('A cart item is no longer available');
      }
      if (!variant.inventory) throw new ConflictException('Inventory is not configured for a cart item');
      const available = Math.max(variant.inventory.quantity - variant.inventory.reserved, 0);
      if (available < item.quantity) {
        throw new ConflictException('Available stock changed for ' + variant.sku);
      }
      if (!Number.isSafeInteger(variant.weightGrams) || variant.weightGrams <= 0) {
        throw new ConflictException('Shipping weight is missing for ' + variant.sku);
      }
      currencies.add(variant.currency);
      const lineTotal = variant.price * item.quantity;
      subtotal += lineTotal;
      totalWeightGrams += variant.weightGrams * item.quantity;
      return {
        variantId: variant.id,
        sku: variant.sku,
        productName: variant.product.name,
        title: variant.title,
        quantity: item.quantity,
        unitPrice: variant.price,
        currency: variant.currency,
        lineTotal,
        weightGrams: variant.weightGrams,
        available,
      };
    });

    if (currencies.size !== 1) {
      throw new BadRequestException('Checkout currently supports one currency per cart');
    }
    if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(totalWeightGrams)) {
      throw new BadRequestException('Cart totals exceed supported limits');
    }

    return { address, items, subtotal, currency: [...currencies][0], totalWeightGrams };
  }

  async preview(userId: string, addressId: string) {
    const context = await this.context(userId, addressId);
    return {
      ...context,
      shippingQuoted: false,
      taxQuoted: false,
      discountsApplied: false,
      orderCanBePlaced: false,
      notice: 'Shipping, tax, discounts and payment are not yet configured. No order or inventory reservation has been created.',
    };
  }

  async shippingRates(userId: string, addressId: string) {
    const context = await this.context(userId, addressId);
    const rates = await this.shipping.quote({
      countryCode: context.address.countryCode,
      postalCode: context.address.postalCode,
      weightGrams: context.totalWeightGrams,
      subtotal: context.subtotal,
      currency: context.currency,
    });
    const validRates = rates.filter((rate: ShippingRate) =>
      Number.isSafeInteger(rate.amount) && rate.amount >= 0 && rate.currency === context.currency,
    );
    if (validRates.length !== rates.length) {
      throw new BadGatewayException('Shipping provider returned an invalid rate or currency');
    }
    return { rates: validRates, currency: context.currency, totalWeightGrams: context.totalWeightGrams };
  }
}
