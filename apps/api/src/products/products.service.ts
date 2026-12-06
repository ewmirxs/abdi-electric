import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

function exposeAvailableInventory<T extends { inventory: { quantity: number; reserved: number } | null }>(variant: T) {
  return {
    ...variant,
    inventory: variant.inventory
      ? { available: Math.max(variant.inventory.quantity - variant.inventory.reserved, 0) }
      : null,
  };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: { q?: string; category?: string; page: number; limit: number }) {
    const where = {
      status: 'PUBLISHED',
      ...(params.q
        ? {
            OR: [
              { name: { contains: params.q, mode: 'insensitive' as const } },
              { description: { contains: params.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      ...(params.category
        ? { categories: { some: { category: { slug: params.category } } } }
        : {}),
    };
    const orderBy = { createdAt: 'desc' as const };
    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: {
          brand: true,
          images: { orderBy: { position: 'asc' } },
          variants: {
            where: { isActive: true },
            include: { inventory: { select: { quantity: true, reserved: true } } },
          },
        },
        orderBy,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    const items = products.map((product) => ({
      ...product,
      variants: product.variants.map(exposeAvailableInventory),
    }));

    return {
      items,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        pages: Math.ceil(total / params.limit),
      },
    };
  }

  async detail(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: 'PUBLISHED' },
      include: {
        brand: true,
        categories: { include: { category: true } },
        images: { orderBy: { position: 'asc' } },
        variants: {
          where: { isActive: true },
          include: { inventory: { select: { quantity: true, reserved: true } } },
        },
        reviews: {
          where: { approvedAt: { not: null } },
          include: { user: { select: { firstName: true } } },
        },
      },
    });

    if (!product) return null;

    return {
      ...product,
      variants: product.variants.map(exposeAvailableInventory),
    };
  }
}
