import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
        shippingAddressSnapshot: true,
        shippingServiceCode: true,
        shippingServiceName: true,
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
  async transition(
    number: string,
    actorId: string,
    input: { status: 'PROCESSING' | 'SHIPPED' | 'DELIVERED'; carrier?: string; trackingNumber?: string; trackingUrl?: string },
  ) {
    if (input.status === 'SHIPPED') {
      if (!input.carrier?.trim() || !input.trackingNumber?.trim() || !input.trackingUrl?.trim()) {
        throw new BadRequestException('Carrier, tracking number and HTTPS tracking URL are required before shipping');
      }
      let trackingUrl: URL;
      try { trackingUrl = new URL(input.trackingUrl); } catch { throw new BadRequestException('Tracking URL is invalid'); }
      if (trackingUrl.protocol !== 'https:' || trackingUrl.username || trackingUrl.password) {
        throw new BadRequestException('Tracking URL must be a safe HTTPS URL');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Order" WHERE "number" = ${number} FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Order not found');
      const order = await tx.order.findUnique({
        where: { id: locked[0].id },
        select: { id: true, status: true },
      });
      if (!order) throw new NotFoundException('Order not found');

      const allowed =
        (order.status === 'PAID' && input.status === 'PROCESSING') ||
        (order.status === 'PROCESSING' && input.status === 'SHIPPED') ||
        (order.status === 'SHIPPED' && input.status === 'DELIVERED');
      if (!allowed) {
        throw new ConflictException(`Invalid order transition: ${order.status} -> ${input.status}`);
      }

      let shipmentId: string | undefined;
      if (input.status === 'SHIPPED') {
        const shipment = await tx.shipment.create({
          data: {
            orderId: order.id,
            provider: input.carrier!.trim(),
            trackingNumber: input.trackingNumber!.trim(),
            trackingUrl: input.trackingUrl!.trim(),
            status: 'SHIPPED',
            shippedAt: new Date(),
          },
          select: { id: true },
        });
        shipmentId = shipment.id;
      } else if (input.status === 'DELIVERED') {
        const shipment = await tx.shipment.findFirst({
          where: { orderId: order.id, status: 'SHIPPED' },
          orderBy: { shippedAt: 'desc' },
          select: { id: true },
        });
        if (!shipment) throw new ConflictException('A shipped tracking record is required before delivery');
        await tx.shipment.update({
          where: { id: shipment.id },
          data: { status: 'DELIVERED', deliveredAt: new Date() },
        });
        shipmentId = shipment.id;
      }

      await tx.order.update({ where: { id: order.id }, data: { status: input.status } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'ORDER_STATUS_CHANGED',
          entity: 'Order',
          entityId: order.id,
          metadata: {
            from: order.status,
            to: input.status,
            ...(shipmentId ? { shipmentId } : {}),
          } as Prisma.InputJsonValue,
        },
      });
      return { number, status: input.status, shipmentId: shipmentId ?? null };
    });
  }

}
