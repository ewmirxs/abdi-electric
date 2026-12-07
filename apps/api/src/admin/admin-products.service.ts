import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService as DatabaseService } from '../prisma.service';
import type { CreateAdminProductDto, UpdateAdminProductDto, UpdateInventoryDto } from './admin-products.dto';

const adminProductInclude = {
  brand: { select: { id: true, name: true } },
  categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
  images: { orderBy: { position: 'asc' as const } },
  variants: {
    orderBy: { sku: 'asc' as const },
    include: { inventory: { select: { quantity: true, reserved: true, lowStockThreshold: true } } },
  },
} as const;

@Injectable()
export class AdminProductsService {
  constructor(private readonly prisma: DatabaseService) {}

  brands() {
    return this.prisma.brand.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });
  }

  categories() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true } });
  }

  list() {
    return this.prisma.product.findMany({
      orderBy: { updatedAt: 'desc' },
      include: adminProductInclude,
    });
  }

  private async validateRelations(tx: Prisma.TransactionClient, brandId?: string | null, categoryIds: string[] = []) {
    if (brandId && !(await tx.brand.findUnique({ where: { id: brandId }, select: { id: true } }))) {
      throw new NotFoundException('Brand not found');
    }
    if (categoryIds.length) {
      const count = await tx.category.count({ where: { id: { in: categoryIds } } });
      if (count !== new Set(categoryIds).size) throw new NotFoundException('One or more categories were not found');
    }
  }

  async create(actorId: string, input: CreateAdminProductDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.validateRelations(tx, input.brandId, input.categoryIds ?? []);
        const product = await tx.product.create({
          data: {
            name: input.name.trim(),
            slug: input.slug,
            description: input.description.trim(),
            status: 'DRAFT',
            brandId: input.brandId ?? null,
            categories: {
              create: (input.categoryIds ?? []).map((categoryId) => ({
                category: { connect: { id: categoryId } },
              })),
            },
            images: {
              create: (input.images ?? []).map((image, index) => ({
                url: image.url, alt: image.alt, position: image.position ?? index,
              })),
            },
            variants: {
              create: input.variants.map((variant) => ({
                sku: variant.sku.trim(),
                title: variant.title.trim(),
                attributes: variant.attributes as Prisma.InputJsonValue,
                price: variant.price,
                weightGrams: variant.weightGrams,
                currency: variant.currency ?? 'IRT',
                isActive: variant.isActive ?? true,
                inventory: {
                  create: {
                    quantity: variant.quantity,
                    lowStockThreshold: variant.lowStockThreshold ?? 5,
                  },
                },
              })),
            },
          },
          include: adminProductInclude,
        });
        await tx.auditLog.create({
          data: {
            actorId, action: 'PRODUCT_CREATED', entity: 'Product', entityId: product.id,
            metadata: { slug: product.slug, name: product.name },
          },
        });
        return product;
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A product slug or SKU already exists');
      }
      throw error;
    }
  }

  async update(actorId: string, productId: string, input: UpdateAdminProductDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
      const current = await tx.product.findUnique({ where: { id: productId }, select: { id: true } });
      if (!current) throw new NotFoundException('Product not found');
      await this.validateRelations(tx, input.brandId, input.categoryIds ?? []);
      await tx.product.update({
        where: { id: productId },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.description !== undefined ? { description: input.description.trim() } : {}),
          ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
        },
      });
      if (input.categoryIds !== undefined) {
        await tx.productCategory.deleteMany({ where: { productId } });
        if (input.categoryIds.length) {
          await tx.productCategory.createMany({
            data: [...new Set(input.categoryIds)].map((categoryId) => ({ productId, categoryId })),
            skipDuplicates: true,
          });
        }
      }
      await tx.auditLog.create({
        data: {
          actorId, action: 'PRODUCT_UPDATED', entity: 'Product', entityId: productId,
          metadata: { fields: Object.keys(input) },
        },
      });
      return tx.product.findUniqueOrThrow({ where: { id: productId }, include: adminProductInclude });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A product slug already exists');
      }
      throw error;
    }
  }

  async setStatus(actorId: string, productId: string, status: 'DRAFT' | 'PUBLISHED') {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        include: { variants: { where: { isActive: true }, include: { inventory: true } } },
      });
      if (!product) throw new NotFoundException('Product not found');
      if (status === 'PUBLISHED') {
        if (!product.variants.length || product.variants.some((variant) => !variant.inventory)) {
          throw new ConflictException('A published product needs at least one active variant with an inventory record');
        }
      }
      const updated = await tx.product.update({
        where: { id: productId }, data: { status }, include: adminProductInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId, action: status === 'PUBLISHED' ? 'PRODUCT_PUBLISHED' : 'PRODUCT_DRAFTED',
          entity: 'Product', entityId: productId, metadata: { status },
        },
      });
      return updated;
    });
  }

  async setInventory(actorId: string, productId: string, variantId: string, input: UpdateInventoryDto) {
    return this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findFirst({
        where: { id: variantId, productId }, include: { inventory: true },
      });
      if (!variant) throw new NotFoundException('Product variant not found');
      if (!variant.inventory) throw new NotFoundException('Inventory record not found');
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Inventory" WHERE "id" = ${variant.inventory.id} FOR UPDATE
      `;
      const lockedInventory = await tx.inventory.findUnique({
        where: { id: variant.inventory.id },
        select: { quantity: true },
      });
      if (!lockedInventory) throw new NotFoundException('Inventory record not found');
      const previousQuantity = lockedInventory.quantity;
      const rows = await tx.$queryRaw<Array<{ id: string; quantity: number; reserved: number }>>`
        UPDATE "Inventory"
        SET "quantity" = ${input.quantity}, "updatedAt" = NOW()
        WHERE "id" = ${variant.inventory.id} AND ${input.quantity} >= "reserved"
        RETURNING "id", "quantity", "reserved"
      `;
      if (!rows.length) {
        throw new ConflictException('Stock cannot be set below the currently reserved quantity');
      }
      const delta = input.quantity - previousQuantity;
      if (delta !== 0) {
        await tx.inventoryMovement.create({
          data: {
            inventoryId: variant.inventory.id, type: 'ADJUSTMENT', quantity: delta,
            note: input.note?.trim() || 'Admin stock adjustment',
            reference: 'admin:' + actorId,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId, action: 'INVENTORY_ADJUSTED', entity: 'ProductVariant', entityId: variantId,
          metadata: { productId, previousQuantity, quantity: input.quantity, reserved: rows[0].reserved },
        },
      });
      return { variantId, quantity: rows[0].quantity, reserved: rows[0].reserved, available: rows[0].quantity - rows[0].reserved };
    });
  }
}
