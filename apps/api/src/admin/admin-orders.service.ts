import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';

const orderStatuses = new Set<string>(Object.values(OrderStatus));

@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  list(status?: string) {
    if (status && !orderStatuses.has(status)) {
      throw new BadRequestException('Invalid order status filter');
    }
    return this.prisma.order.findMany({
      where: status ? { status: status as OrderStatus } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        number: true,
        email: true,
        status: true,
        currency: true,
        subtotal: true,
        discountTotal: true,
        shippingTotal: true,
        taxTotal: true,
        grandTotal: true,
        createdAt: true,
        _count: { select: { items: true } },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 3,
          select: { id: true, provider: true, status: true, amount: true, currency: true, createdAt: true },
        },
        shippingAddressSnapshot: true,
        shipments: {
          orderBy: { shippedAt: 'desc' },
          take: 3,
          select: { id: true, provider: true, trackingNumber: true, trackingUrl: true, status: true, shippedAt: true, deliveredAt: true },
        },
      },
    });
  }

  async get(number: string) {
    const order = await this.prisma.order.findUnique({
      where: { number },
      select: {
        id: true,
        number: true,
        email: true,
        status: true,
        currency: true,
        subtotal: true,
        discountTotal: true,
        shippingTotal: true,
        taxTotal: true,
        grandTotal: true,
        createdAt: true,
        items: {
          orderBy: { id: 'asc' },
          select: { id: true, sku: true, title: true, quantity: true, unitPrice: true, total: true },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, provider: true, status: true, amount: true, currency: true, createdAt: true },
        },
        shipments: {
          orderBy: { shippedAt: 'desc' },
          select: { id: true, provider: true, trackingNumber: true, trackingUrl: true, status: true, shippedAt: true, deliveredAt: true },
        },
        shippingAddress: {
          select: {
            recipient: true, line1: true, line2: true, city: true, region: true,
            postalCode: true, countryCode: true, phone: true,
          },
        },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
}
