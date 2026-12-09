import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { PaymentProvider, PaymentIntentState } from '../payments/payment-provider';
import { PaymentWebhookService } from '../payments/payment-webhook.service';

@Injectable()
export class OrderReservationExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderReservationExpiryService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: PaymentWebhookService,
    @Inject('PAYMENT_PROVIDER') private readonly provider: PaymentProvider,
  ) {}

  onModuleInit() {
    if (
      process.env.ORDER_RESERVATION_EXPIRY_ENABLED === 'true' &&
      this.provider.name !== 'unconfigured'
    ) {
      this.timer = setInterval(() => {
        void this.processExpiredReservations().catch((error: unknown) => {
          this.logger.error('Reservation expiry cycle failed', error instanceof Error ? error.stack : undefined);
        });
      }, 30_000);
      this.timer.unref?.();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private isValidState(state: PaymentIntentState, payment: { amount: number; currency: string }) {
    return Boolean(
      state &&
      typeof state.id === 'string' && state.id.trim() &&
      ['PENDING', 'REQUIRES_ACTION', 'SUCCEEDED', 'FAILED', 'CANCELLED'].includes(state.status) &&
      Number.isSafeInteger(state.amount) && state.amount === payment.amount &&
      state.currency === payment.currency,
    );
  }

  private async releaseLease(orderId: string) {
    await this.prisma.order.updateMany({
      where: { id: orderId, status: 'PAYMENT_PENDING' },
      data: { reservationLeaseUntil: null },
    });
  }

  /**
   * Claims expired reservations with a database lease, then reconciles/cancels the
   * remote payment intent before touching stock. A process restart is safe because
   * the lease expires and the next worker resumes the persisted order.
   */
  async processExpiredReservations(limit = 25) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError('Reservation expiry batch size must be between 1 and 100');
    }
    if (this.running || this.provider.name === 'unconfigured') {
      return { processed: 0, claimed: 0, skipped: true };
    }

    this.running = true;
    let claimedCount = 0;
    let processedCount = 0;
    try {
      const now = new Date();
      const candidates = await this.prisma.order.findMany({
        where: {
          status: 'PAYMENT_PENDING',
          reservationExpiresAt: { lte: now },
          OR: [
            { reservationLeaseUntil: null },
            { reservationLeaseUntil: { lt: now } },
          ],
        },
        orderBy: [{ reservationExpiresAt: 'asc' }, { id: 'asc' }],
        take: limit,
        select: { id: true },
      });

      for (const candidate of candidates) {
        const claimTime = new Date();
        const leaseUntil = new Date(claimTime.getTime() + 2 * 60 * 1000);
        const claim = await this.prisma.order.updateMany({
          where: {
            id: candidate.id,
            status: 'PAYMENT_PENDING',
            reservationExpiresAt: { lte: claimTime },
            OR: [
              { reservationLeaseUntil: null },
              { reservationLeaseUntil: { lt: claimTime } },
            ],
          },
          data: { reservationLeaseUntil: leaseUntil },
        });
        if (claim.count !== 1) continue;
        claimedCount += 1;

        try {
          const payment = await this.prisma.payment.findFirst({
            where: { orderId: candidate.id },
            orderBy: { createdAt: 'desc' },
          });
          if (!payment) {
            // An order without its payment row violates the atomic placement invariant.
            // Do not release stock automatically; leave an audit trail for intervention.
            await this.prisma.auditLog.create({
              data: {
                action: 'ORDER_RESERVATION_EXPIRY_MISSING_PAYMENT',
                entity: 'Order',
                entityId: candidate.id,
              },
            });
            await this.releaseLease(candidate.id);
            continue;
          }

          let state = await this.provider.getIntent({
            idempotencyKey: payment.idempotencyKey,
            ...(payment.providerReference ? { paymentReference: payment.providerReference } : {}),
          });
          if (!this.isValidState(state, payment)) {
            throw new Error('Payment provider returned an invalid reconciliation state');
          }

          if (state.status === 'PENDING' || state.status === 'REQUIRES_ACTION') {
            state = await this.provider.cancelIntent({
              idempotencyKey: payment.idempotencyKey,
              ...(payment.providerReference ? { paymentReference: payment.providerReference } : {}),
            });
            if (!this.isValidState(state, payment)) {
              throw new Error('Payment provider returned an invalid cancellation state');
            }
          }

          if (!payment.providerReference) {
            await this.prisma.payment.update({
              where: { id: payment.id },
              data: { providerReference: state.id },
            });
          }

          if (state.status === 'SUCCEEDED' || state.status === 'FAILED' || state.status === 'CANCELLED') {
            const result = await this.webhooks.reconcileProviderState({
              eventId: `reservation-expiry:${payment.id}:${state.status}`,
              paymentReference: payment.providerReference ?? state.id,
              status: state.status === 'SUCCEEDED' ? 'SUCCEEDED' : 'FAILED',
              amount: state.amount,
              currency: state.currency,
            });
            if (result.processed) processedCount += 1;
            else await this.releaseLease(candidate.id);
          } else {
            // Provider did not confirm cancellation. Keep stock reserved and retry after lease expiry.
            await this.releaseLease(candidate.id);
          }
        } catch (error) {
          await this.releaseLease(candidate.id).catch(() => undefined);
          this.logger.warn(
            `Reservation ${candidate.id} remains held pending payment reconciliation: ${error instanceof Error ? error.message : 'unknown error'}`,
          );
        }
      }

      return { processed: processedCount, claimed: claimedCount, skipped: false };
    } finally {
      this.running = false;
    }
  }
}
