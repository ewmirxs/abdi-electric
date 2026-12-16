import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import type { PaymentProvider, PaymentIntent } from '../payments/payment-provider';
import { PaymentWebhookService } from '../payments/payment-webhook.service';
import type { ShippingProvider, ShippingRate } from '../shipping/shipping-provider';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    @Inject('SHIPPING_PROVIDER') private readonly shipping: ShippingProvider,
    @Inject('PAYMENT_PROVIDER') private readonly payment: PaymentProvider,
    private readonly paymentWebhooks: PaymentWebhookService,
  ) {}

  private async context(
    userId: string,
    addressId: string,
    db: PrismaService | Prisma.TransactionClient = this.prisma,
  ) {
    const address = await db.address.findFirst({
      where: { id: addressId, userId },
      select: {
        id: true, label: true, recipient: true, line1: true, line2: true,
        city: true, region: true, postalCode: true, countryCode: true, phone: true,
      },
    });
    if (!address) throw new NotFoundException('Delivery address not found');

    const cart = await db.cart.findUnique({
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
      if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        throw new ConflictException('A cart item has an invalid quantity');
      }
      if (!variant.inventory) throw new ConflictException('Inventory is not configured for a cart item');
      const available = Math.max(variant.inventory.quantity - variant.inventory.reserved, 0);
      if (available < item.quantity) {
        throw new ConflictException('Available stock changed for ' + variant.sku);
      }
      if (!Number.isSafeInteger(variant.price) || variant.price < 0) {
        throw new ConflictException('A cart item has an invalid price: ' + variant.sku);
      }
      if (!Number.isSafeInteger(variant.weightGrams) || variant.weightGrams <= 0) {
        throw new ConflictException('Shipping weight is missing for ' + variant.sku);
      }
      currencies.add(variant.currency);
      const lineTotal = variant.price * item.quantity;
      const lineWeight = variant.weightGrams * item.quantity;
      if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(lineWeight)) {
        throw new BadRequestException('Cart totals exceed supported limits');
      }
      subtotal += lineTotal;
      totalWeightGrams += lineWeight;
      if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(totalWeightGrams)) {
        throw new BadRequestException('Cart totals exceed supported limits');
      }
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

    return { cartId: cart.id, address, items, subtotal, currency: [...currencies][0], totalWeightGrams };
  }

  private async normalizedRates(context: {
    address: { countryCode: string; postalCode: string };
    totalWeightGrams: number;
    subtotal: number;
    currency: string;
  }) {
    const rates = await this.shipping.quote({
      countryCode: context.address.countryCode,
      postalCode: context.address.postalCode,
      weightGrams: context.totalWeightGrams,
      subtotal: context.subtotal,
      currency: context.currency,
    });
    if (!Array.isArray(rates)) {
      throw new BadGatewayException('Shipping provider returned an invalid rate list');
    }
    const serviceCodes = new Set<string>();
    for (const rate of rates as ShippingRate[]) {
      if (
        !rate ||
        typeof rate.serviceCode !== 'string' || !rate.serviceCode.trim() ||
        typeof rate.serviceName !== 'string' || !rate.serviceName.trim() ||
        !Number.isSafeInteger(rate.amount) || rate.amount < 0 ||
        rate.currency !== context.currency ||
        (rate.estimatedDays !== undefined &&
          (!Number.isSafeInteger(rate.estimatedDays) || rate.estimatedDays < 1)) ||
        serviceCodes.has(rate.serviceCode.trim())
      ) {
        throw new BadGatewayException('Shipping provider returned an invalid or duplicate rate');
      }
      serviceCodes.add(rate.serviceCode.trim());
    }
    return (rates as ShippingRate[]).map((rate) => ({
      serviceCode: rate.serviceCode.trim(),
      serviceName: rate.serviceName.trim(),
      amount: rate.amount,
      currency: rate.currency,
      ...(rate.estimatedDays !== undefined ? { estimatedDays: rate.estimatedDays } : {}),
    }));
  }

  private fingerprint(
    context: {
      address: Record<string, unknown>;
      items: Array<{
        variantId: string; sku: string; productName: string; title: string;
        quantity: number; unitPrice: number; currency: string; lineTotal: number;
      }>;
      subtotal: number;
      currency: string;
    },
    shippingServiceCode: string,
    shippingServiceName: string,
    shippingAmount: number,
  ) {
    const payload = {
      address: context.address,
      items: [...context.items]
        .sort((a, b) => a.variantId.localeCompare(b.variantId))
        .map(({ variantId, sku, productName, title, quantity, unitPrice, currency, lineTotal }) => ({
          variantId, sku, productName, title, quantity, unitPrice, currency, lineTotal,
        })),
      subtotal: context.subtotal,
      currency: context.currency,
      shippingServiceCode,
      shippingServiceName,
      shippingAmount,
    };
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  private assertPlacementEnabled() {
    const enabled =
      process.env.CHECKOUT_ORDER_PLACEMENT_ENABLED === 'true' &&
      process.env.PAYMENT_WEBHOOKS_ENABLED === 'true' &&
      process.env.ORDER_RESERVATION_EXPIRY_ENABLED === 'true' &&
      process.env.CURRENCY_POLICY_APPROVED === 'true' &&
      process.env.TAX_POLICY_APPROVED === 'true';
    if (!enabled) {
      throw new ServiceUnavailableException(
        'Order placement is disabled until payment webhooks, durable reservation expiry, currency and tax policies are approved and enabled.',
      );
    }
    if (this.payment.name === 'unconfigured' || this.shipping.name === 'unconfigured') {
      throw new ServiceUnavailableException('Payment and shipping providers must both be configured before placing an order.');
    }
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
    const rates = await this.normalizedRates(context);
    return { rates, currency: context.currency, totalWeightGrams: context.totalWeightGrams };
  }

  private async createOrResumePayment(orderId: string) {
    const paymentKey = `order:${orderId}:payment`;
    const payment = await this.prisma.payment.findUnique({ where: { idempotencyKey: paymentKey } });
    if (!payment) throw new ServiceUnavailableException('Order payment record is unavailable; contact support.');

    if (payment.status === 'FAILED' || payment.status === 'REFUNDED') {
      throw new ConflictException('This payment attempt is final; a new payment attempt requires a new order workflow.');
    }
    if (payment.status === 'SUCCEEDED') {
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: { number: true, status: true, currency: true, grandTotal: true },
      });
      return { order, payment: { status: payment.status, provider: payment.provider }, alreadyPaid: true };
    }
    if (payment.provider !== this.payment.name) {
      throw new ConflictException('The payment provider for this order has changed; automatic retry is blocked.');
    }

    let intent: PaymentIntent;
    try {
      intent = await this.payment.createIntent({
        orderId,
        amount: payment.amount,
        currency: payment.currency,
        idempotencyKey: paymentKey,
      });
    } catch (error) {
      // A timeout can be ambiguous. Keep the reservation and retry with the same provider idempotency key.
      throw error;
    }
    if (
      !intent ||
      typeof intent.id !== 'string' || !intent.id.trim() ||
      !['PENDING', 'REQUIRES_ACTION'].includes(intent.status)
    ) {
      throw new BadGatewayException('Payment provider returned an invalid payment intent');
    }
    if (intent.redirectUrl) {
      let redirect: URL;
      try { redirect = new URL(intent.redirectUrl); } catch { throw new BadGatewayException('Payment provider returned an invalid redirect URL'); }
      if (redirect.protocol !== 'https:' || redirect.username || redirect.password) {
        throw new BadGatewayException('Payment provider returned an unsafe redirect URL');
      }
    }

    const updated = await this.prisma.payment.update({
      where: { idempotencyKey: paymentKey },
      data: {
        providerReference: intent.id,
        status: intent.status === 'REQUIRES_ACTION' ? 'REQUIRES_ACTION' : 'INITIATED',
      },
      select: { provider: true, providerReference: true, status: true, amount: true, currency: true },
    });
    await this.paymentWebhooks.processPendingForPayment(payment.id);
    const finalPayment = await this.prisma.payment.findUnique({ where: { id: payment.id } });
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { number: true, status: true, currency: true, grandTotal: true },
    });
    return {
      order,
      payment: {
        provider: updated.provider,
        reference: updated.providerReference,
        status: finalPayment?.status ?? updated.status,
        amount: updated.amount,
        currency: updated.currency,
        redirectUrl: intent.redirectUrl,
      },
      alreadyPaid: false,
    };
  }

  async placeOrder(
    userId: string,
    input: { addressId: string; shippingServiceCode: string; idempotencyKey: string },
  ) {
    this.assertPlacementEnabled();
    if (!/^[A-Za-z0-9._:-]{16,128}$/.test(input.idempotencyKey)) {
      throw new BadRequestException('A valid checkout idempotency key is required');
    }

    const existing = await this.prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      select: {
        id: true, userId: true, status: true, shippingAddressId: true,
        shippingServiceCode: true, shippingServiceName: true, requestFingerprint: true,
      },
    });
    if (existing) {
      if (
        existing.userId !== userId ||
        existing.shippingAddressId !== input.addressId ||
        existing.shippingServiceCode !== input.shippingServiceCode
      ) {
        throw new ConflictException('This idempotency key has already been used for a different checkout request');
      }
      if (existing.status === 'CANCELLED' || existing.status === 'REFUNDED') {
        throw new ConflictException('This order is no longer payable');
      }
      const cart = await this.prisma.cart.findUnique({
        where: { userId },
        select: { items: { select: { id: true } } },
      });
      if (cart?.items.length) {
        const context = await this.context(userId, input.addressId);
        const rates = await this.normalizedRates(context);
        const selected = rates.find((rate) => rate.serviceCode === input.shippingServiceCode);
        if (!selected) throw new ConflictException('The selected shipping service is no longer available');
        const fingerprint = this.fingerprint(context, selected.serviceCode, selected.serviceName, selected.amount);
        if (fingerprint !== existing.requestFingerprint) {
          throw new ConflictException('This idempotency key has already been used for a different cart or address');
        }
      }
      return this.createOrResumePayment(existing.id);
    }

    const initialContext = await this.context(userId, input.addressId);
    const initialRates = await this.normalizedRates(initialContext);
    const selectedRate = initialRates.find((rate) => rate.serviceCode === input.shippingServiceCode);
    if (!selectedRate) throw new ConflictException('The selected shipping service is not available');
    const requestFingerprint = this.fingerprint(initialContext, selectedRate.serviceCode, selectedRate.serviceName, selectedRate.amount);
    const grandTotal = initialContext.subtotal + selectedRate.amount;
    if (!Number.isSafeInteger(grandTotal)) throw new BadRequestException('Checkout total exceeds supported limits');

    let orderId: string;
    try {
      orderId = await this.prisma.$transaction(async (tx) => {
        // AddressService and CartService use these same parent-row locks for their mutations.
        const userRows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        if (!userRows.length) throw new NotFoundException('Customer not found');
        const cartRows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE`;
        if (!cartRows.length) throw new BadRequestException('Your cart is empty');

        const duplicate = await tx.order.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: { id: true, userId: true, shippingAddressId: true, shippingServiceCode: true, shippingServiceName: true, requestFingerprint: true },
        });
        if (duplicate) {
          if (
            duplicate.userId !== userId ||
            duplicate.shippingAddressId !== input.addressId ||
            duplicate.shippingServiceCode !== input.shippingServiceCode ||
            duplicate.shippingServiceName !== selectedRate.serviceName ||
            duplicate.requestFingerprint !== requestFingerprint
          ) {
            throw new ConflictException('This idempotency key has already been used for a different checkout request');
          }
          return duplicate.id;
        }

        const currentContext = await this.context(userId, input.addressId, tx);
        const currentFingerprint = this.fingerprint(currentContext, selectedRate.serviceCode, selectedRate.serviceName, selectedRate.amount);
        if (currentFingerprint !== requestFingerprint) {
          throw new ConflictException('Cart, address or pricing changed during checkout; review and retry');
        }
        const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
        if (!user) throw new NotFoundException('Customer not found');

        const orderId = randomUUID();
        const number = `AE-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
        const order = await tx.order.create({
          data: {
            id: orderId,
            number,
            userId,
            email: user.email,
            status: 'PAYMENT_PENDING',
            currency: currentContext.currency,
            subtotal: currentContext.subtotal,
            shippingTotal: selectedRate.amount,
            taxTotal: 0,
            discountTotal: 0,
            grandTotal,
            shippingAddressId: currentContext.address.id,
            shippingAddressSnapshot: {
              recipient: currentContext.address.recipient,
              phone: currentContext.address.phone,
              line1: currentContext.address.line1,
              line2: currentContext.address.line2,
              city: currentContext.address.city,
              region: currentContext.address.region,
              postalCode: currentContext.address.postalCode,
              countryCode: currentContext.address.countryCode,
            } as Prisma.InputJsonValue,
            idempotencyKey: input.idempotencyKey,
            requestFingerprint,
            shippingServiceCode: selectedRate.serviceCode,
            shippingServiceName: selectedRate.serviceName,
            reservationExpiresAt: expiresAt,
            items: {
              create: currentContext.items.map((item) => ({
                variantId: item.variantId,
                sku: item.sku,
                title: `${item.productName} — ${item.title}`,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                total: item.lineTotal,
              })),
            },
          },
          select: { id: true },
        });

        for (const item of [...currentContext.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
          await this.inventory.reserveInTransaction(tx, item.variantId, item.quantity, orderId);
        }

        await tx.payment.create({
          data: {
            orderId,
            provider: this.payment.name,
            status: 'INITIATED',
            amount: grandTotal,
            currency: currentContext.currency,
            idempotencyKey: `order:${orderId}:payment`,
          },
        });
        await tx.cartItem.deleteMany({ where: { cartId: currentContext.cartId } });
        return order.id;
      }, { maxWait: 5000, timeout: 15000 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const concurrent = await this.prisma.order.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: { id: true, userId: true, shippingAddressId: true, shippingServiceCode: true, shippingServiceName: true, requestFingerprint: true },
        });
        if (
          concurrent &&
          concurrent.userId === userId &&
          concurrent.shippingAddressId === input.addressId &&
          concurrent.shippingServiceCode === input.shippingServiceCode &&
          concurrent.shippingServiceName === selectedRate.serviceName &&
          concurrent.requestFingerprint === requestFingerprint
        ) return this.createOrResumePayment(concurrent.id);
      }
      throw error;
    }

    return this.createOrResumePayment(orderId);
  }
}
