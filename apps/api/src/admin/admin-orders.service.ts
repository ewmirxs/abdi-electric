import { BadRequestException, Injectable } from '@nestjs/common';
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
        shipments: {
          orderBy: { shippedAt: 'desc' },
          take: 3,
          select: { id: true, provider: true, trackingNumber: true, trackingUrl: true, status: true, shippedAt: true, deliveredAt: true },
        },
      },
    });
  }
}
