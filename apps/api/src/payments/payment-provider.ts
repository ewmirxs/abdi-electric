export type PaymentIntentStatus = 'PENDING' | 'REQUIRES_ACTION' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
export type PaymentIntent = { id: string; redirectUrl?: string; status: 'PENDING' | 'REQUIRES_ACTION' };
export type PaymentIntentState = { id: string; status: PaymentIntentStatus; amount: number; currency: string };
export type VerifiedPaymentEvent = { eventId: string; paymentReference: string; status: 'SUCCEEDED' | 'FAILED' | 'REFUNDED'; amount: number; currency: string };
export interface PaymentProvider {
  readonly name: string;
  createIntent(input: { orderId: string; amount: number; currency: string; idempotencyKey: string }): Promise<PaymentIntent>;
  verifyWebhook(rawBody: Buffer, signature: string): Promise<VerifiedPaymentEvent>;
  getIntent(input: { idempotencyKey: string; paymentReference?: string }): Promise<PaymentIntentState>;
  cancelIntent(input: { idempotencyKey: string; paymentReference?: string }): Promise<PaymentIntentState>;
  refund(input: { paymentReference: string; amount?: number; idempotencyKey: string }): Promise<{ reference: string; status: 'PENDING' | 'SUCCEEDED' }>;
}
