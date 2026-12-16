import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

const orderSelect = {
  id: true,
  number: true,
  status: true,
  currency: true,
  subtotal: true,
  discountTotal: true,
  shippingTotal: true,
  taxTotal: true,
  grandTotal: true,
  createdAt: true,
  shippingAddressSnapshot: true,
  shippingServiceCode: true,
  shippingServiceName: true,
  items: {
    select: { id: true, sku: true, title: true, quantity: true, unitPrice: true, total: true },
  },
  payments: {
    orderBy: { createdAt: 'desc' as const },
    select: { id: true, provider: true, status: true, amount: true, currency: true, createdAt: true },
  },
  shipments: {
    select: { id: true, provider: true, trackingNumber: true, trackingUrl: true, status: true, shippedAt: true, deliveredAt: true },
  },
  shippingAddress: {
    select: {
      recipient: true, line1: true, line2: true, city: true, region: true,
      postalCode: true, countryCode: true, phone: true,
    },
  },
} as const;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: orderSelect,
    });
  }

  async get(userId: string, number: string) {
    const order = await this.prisma.order.findFirst({
      where: { userId, number },
      select: orderSelect,
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
}
