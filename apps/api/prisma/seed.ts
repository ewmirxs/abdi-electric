import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  await prisma.role.upsert({ where: { name: 'CUSTOMER' }, update: {}, create: { name: 'CUSTOMER', description: 'Default customer role' } });
  await prisma.role.upsert({ where: { name: 'ADMIN' }, update: {}, create: { name: 'ADMIN', description: 'Store administrator' } });
  const category = await prisma.category.upsert({ where: { slug: 'everyday-essentials' }, update: {}, create: { name: 'Everyday Essentials', slug: 'everyday-essentials' } });
  const brand = await prisma.brand.upsert({ where: { slug: 'atelier-house' }, update: {}, create: { name: 'Atelier House', slug: 'atelier-house' } });
  const product = await prisma.product.upsert({ where: { slug: 'minimal-weekender' }, update: {}, create: { name: 'The Minimal Weekender', slug: 'minimal-weekender', description: 'A considered carryall for short escapes, crafted with durable materials and thoughtful details.', status: 'PUBLISHED', brandId: brand.id, categories: { create: { categoryId: category.id } }, images: { create: [{ url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1000', alt: 'Minimal travel bag', position: 0 }] }, variants: { create: { sku: 'AH-WEEKENDER-01', title: 'One size · Sand', attributes: { color: 'Sand', size: 'One size' }, price: 18900, currency: 'USD', inventory: { create: { quantity: 24 } } } } } });
  console.log(`Seeded catalog product: ${product.name}`);
}
main().finally(() => prisma.$disconnect());
