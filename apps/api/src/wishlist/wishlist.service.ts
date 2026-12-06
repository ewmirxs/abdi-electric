import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.wishlistItem.findMany({
      where: { userId, product: { status: 'PUBLISHED' } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        productId: true,
        createdAt: true,
        product: {
          select: {
            id: true, name: true, slug: true, description: true,
            brand: { select: { name: true } },
            images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
            variants: {
              where: { isActive: true }, orderBy: { price: 'asc' }, take: 1,
              select: { id: true, price: true, currency: true },
            },
          },
        },
      },
    });
  }

  async add(userId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, status: 'PUBLISHED' }, select: { id: true },
    });
    if (!product) throw new NotFoundException('Product not found');
    return this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
      select: { id: true, productId: true, createdAt: true },
    });
  }

  async remove(userId: string, productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { userId, productId } });
    return { success: true };
  }
}
