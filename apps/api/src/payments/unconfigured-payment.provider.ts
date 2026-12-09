import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { PaymentProvider } from './payment-provider';
@Injectable()
export class UnconfiguredPaymentProvider implements PaymentProvider {
  readonly name = 'unconfigured';
  async createIntent(): Promise<never> { throw new ServiceUnavailableException('No payment provider is configured. No payment has been attempted or collected.'); }
  async getIntent(): Promise<never> { throw new ServiceUnavailableException('Payment reconciliation is unavailable until a provider is configured.'); }
  async cancelIntent(): Promise<never> { throw new ServiceUnavailableException('Payment cancellation is unavailable until a provider is configured.'); }
  async verifyWebhook(): Promise<never> { throw new ServiceUnavailableException('Payment webhook verification is unavailable until a provider is configured.'); }
  async refund(): Promise<never> { throw new ServiceUnavailableException('Refunds are unavailable until a provider is configured.'); }
}
