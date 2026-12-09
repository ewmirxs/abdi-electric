import { Controller, Headers, HttpCode, Post, Req } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PaymentWebhookService } from './payment-webhook.service';

@Controller('payments')
export class PaymentWebhookController {
  constructor(private readonly webhooks: PaymentWebhookService) {}

  @Post('webhook')
  @HttpCode(202)
  receive(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-payment-signature') signature?: string,
  ) {
    return this.webhooks.handle(request.rawBody, signature);
  }
}
