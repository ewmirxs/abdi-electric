import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import type { PaymentProvider, VerifiedPaymentEvent } from './payment-provider';

@Injectable()
export class PaymentWebhookService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    @Inject('PAYMENT_PROVIDER') private readonly provider: PaymentProvider,
  ) {}

  private validateEvent(event: VerifiedPaymentEvent) {
    if (
      !event ||
      typeof event.eventId !== 'string' || !event.eventId.trim() || event.eventId.length > 255 ||
      typeof event.paymentReference !== 'string' || !event.paymentReference.trim() || event.paymentReference.length > 255 ||
      !['SUCCEEDED', 'FAILED', 'REFUNDED'].includes(event.status) ||
      !Number.isSafeInteger(event.amount) || event.amount < 0 ||
      typeof event.currency !== 'string' || !/^[A-Z0-9]{3,8}$/.test(event.currency)
    ) {
      throw new BadRequestException('Payment provider returned an invalid verified event');
    }
    return {
      eventId: event.eventId.trim(),
      paymentReference: event.paymentReference.trim(),
      status: event.status,
      amount: event.amount,
      currency: event.currency,
    };
  }

  async handle(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
      throw new BadRequestException('Raw payment webhook body is required');
    }
    if (typeof signature !== 'string' || !signature.trim()) {
      throw new UnauthorizedException('Payment webhook signature is required');
    }

    const event = this.validateEvent(await this.provider.verifyWebhook(rawBody, signature));
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.paymentEvent.findUnique({
          where: { provider_eventId: { provider: this.provider.name, eventId: event.eventId } },
        });
        if (existing) {
          if (
            existing.paymentReference !== event.paymentReference ||
            existing.status !== event.status ||
            existing.amount !== event.amount ||
            existing.currency !== event.currency
          ) {
            throw new ConflictException('Payment event identifier was reused with different event data');
          }
          if (existing.processedAt) return { accepted: true, duplicate: true, processed: true };
          const processed = await this.applyStoredEvent(tx, existing);
          if (processed) {
            await tx.paymentEvent.update({ where: { id: existing.id }, data: { processedAt: new Date() } });
          }
          return { accepted: true, duplicate: true, processed };
        }

        const stored = await tx.paymentEvent.create({
          data: {
            provider: this.provider.name,
            eventId: event.eventId,
            paymentReference: event.paymentReference,
            status: event.status,
            amount: event.amount,
            currency: event.currency,
          },
        });
        const processed = await this.applyStoredEvent(tx, stored);
        if (processed) {
          await tx.paymentEvent.update({ where: { id: stored.id }, data: { processedAt: new Date() } });
        }
        return { accepted: true, duplicate: false, processed };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const duplicate = await this.prisma.paymentEvent.findUnique({
          where: { provider_eventId: { provider: this.provider.name, eventId: event.eventId } },
          select: { processedAt: true },
        });
        if (duplicate) return { accepted: true, duplicate: true, processed: Boolean(duplicate.processedAt) };
      }
      throw error;
    }
  }

  private async applyStoredEvent(
    tx: Prisma.TransactionClient,
    event: {
      id: string;
      provider: string;
      eventId: string;
      paymentReference: string;
      status: string;
      amount: number;
      currency: string;
    },
  ) {
    const payment = await tx.payment.findFirst({
      where: { provider: event.provider, providerReference: event.paymentReference },
    });
    // A provider may deliver the callback before createIntent's response is persisted.
    // Keep the event durable and let processPendingForPayment retry it after the reference is saved.
    if (!payment) return false;
    if (payment.amount !== event.amount || payment.currency !== event.currency) {
      throw new ConflictException('Payment webhook amount or currency does not match the order payment');
    }

    const orderRows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Order" WHERE "id" = ${payment.orderId} FOR UPDATE`;
    if (!orderRows.length) throw new NotFoundException('Order for payment event not found');
    const order = await tx.order.findUnique({
      where: { id: payment.orderId },
      include: { items: { orderBy: { variantId: 'asc' } } },
    });
    if (!order) throw new NotFoundException('Order for payment event not found');

    if (event.status === 'SUCCEEDED') {
      if (order.status === 'PAYMENT_PENDING') {
        for (const item of order.items) {
          if (!item.variantId) throw new ConflictException('Order item has no inventory variant for payment commit');
          await this.inventory.commitInTransaction(tx, item.variantId, item.quantity, order.id);
        }
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCEEDED' } });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'PAID', reservationExpiresAt: null, reservationLeaseUntil: null },
        });
      } else if (order.status === 'CANCELLED') {
        // The provider confirms money was collected after a reservation was cancelled.
        // Never pretend stock is still reserved; flag the order for manual resolution/refund.
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCEEDED' } });
        await tx.order.update({ where: { id: order.id }, data: { status: 'PAYMENT_REVIEW', reservationExpiresAt: null, reservationLeaseUntil: null } });
        await tx.auditLog.create({
          data: {
            action: 'PAYMENT_LATE_SUCCESS_AFTER_CANCELLATION',
            entity: 'Order',
            entityId: order.id,
            metadata: { eventId: event.eventId, paymentReference: event.paymentReference },
          },
        });
      } else if (order.status === 'PAYMENT_REVIEW' || order.status === 'PAID' ||
        order.status === 'PROCESSING' || order.status === 'SHIPPED' || order.status === 'DELIVERED') {
        if (payment.status !== 'SUCCEEDED') {
          await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCEEDED' } });
        }
      }
      return true;
    }

    if (event.status === 'FAILED') {
      if (order.status === 'PAYMENT_PENDING' && payment.status !== 'SUCCEEDED') {
        for (const item of order.items) {
          if (!item.variantId) throw new ConflictException('Order item has no inventory variant for reservation release');
          await this.inventory.releaseInTransaction(tx, item.variantId, item.quantity, order.id);
        }
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED', reservationExpiresAt: null, reservationLeaseUntil: null },
        });
      }
      // Late failure events must never downgrade a paid or review order.
      return true;
    }

    if (event.status === 'REFUNDED') {
      if (order.status === 'PAYMENT_PENDING') {
        // A refund is definitive: release the still-held reservation without ever committing a sale.
        for (const item of order.items) {
          if (!item.variantId) throw new ConflictException('Order item has no inventory variant for refund release');
          await this.inventory.releaseInTransaction(tx, item.variantId, item.quantity, order.id);
        }
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'REFUNDED', reservationExpiresAt: null, reservationLeaseUntil: null },
        });
      } else if (
        payment.status === 'SUCCEEDED' ||
        order.status === 'PAYMENT_REVIEW' ||
        order.status === 'PAID' ||
        order.status === 'PROCESSING' ||
        order.status === 'SHIPPED' ||
        order.status === 'DELIVERED' ||
        order.status === 'CANCELLED'
      ) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'REFUNDED', reservationExpiresAt: null, reservationLeaseUntil: null },
        });
      }
      return true;
    }
    return false;
  }

  async reconcileProviderState(input: {
    eventId: string;
    paymentReference: string;
    status: 'SUCCEEDED' | 'FAILED';
    amount: number;
    currency: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.paymentEvent.findUnique({
        where: { provider_eventId: { provider: this.provider.name, eventId: input.eventId } },
      });
      if (existing?.processedAt) return { processed: true, duplicate: true };
      const event = existing ?? await tx.paymentEvent.create({
        data: {
          provider: this.provider.name,
          eventId: input.eventId,
          paymentReference: input.paymentReference,
          status: input.status,
          amount: input.amount,
          currency: input.currency,
        },
      });
      if (
        event.paymentReference !== input.paymentReference ||
        event.status !== input.status ||
        event.amount !== input.amount ||
        event.currency !== input.currency
      ) throw new ConflictException('Provider reconciliation event conflicts with an existing event');
      const processed = await this.applyStoredEvent(tx, event);
      if (processed) {
        await tx.paymentEvent.update({ where: { id: event.id }, data: { processedAt: new Date() } });
      }
      return { processed, duplicate: Boolean(existing) };
    });
  }

  async processPendingForPayment(paymentId: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment?.providerReference) return { processed: 0 };
    const pending = await this.prisma.paymentEvent.findMany({
      where: {
        provider: payment.provider,
        paymentReference: payment.providerReference,
        processedAt: null,
      },
      orderBy: { createdAt: 'asc' },
      take: 25,
    });
    let processed = 0;
    for (const event of pending) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const stored = await tx.paymentEvent.findUnique({ where: { id: event.id } });
          if (!stored || stored.processedAt) return false;
          const applied = await this.applyStoredEvent(tx, stored);
          if (applied) {
            await tx.paymentEvent.update({ where: { id: stored.id }, data: { processedAt: new Date() } });
          }
          return applied;
        });
        if (result) processed += 1;
      } catch {
        // Keep invalid/unreconciled events pending for operational review; do not lose the verified event.
      }
    }
    return { processed };
  }
}
