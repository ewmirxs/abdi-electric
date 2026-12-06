import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const categories = [
  { name: 'Electrical Supplies', slug: 'electrical-supplies' },
  { name: 'Lighting', slug: 'lighting' },
  { name: 'Smart Home & Automation', slug: 'smart-home-automation' },
  { name: 'CCTV & Security', slug: 'cctv-security' },
  { name: 'Industrial Equipment', slug: 'industrial-equipment' },
  { name: 'Wires & Cables', slug: 'wires-cables' },
  { name: 'Switches & Sockets', slug: 'switches-sockets' },
];

async function main() {
  await prisma.role.upsert({
    where: { name: 'CUSTOMER' },
    update: {},
    create: { name: 'CUSTOMER', description: 'Default customer role' },
  });
  await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Store administrator' },
  });

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name },
      create: category,
    });
  }

  await prisma.brand.upsert({
    where: { slug: 'abdi-electric' },
    update: { name: 'ABDI ELECTRIC' },
    create: {
      name: 'ABDI ELECTRIC',
      slug: 'abdi-electric',
      description: 'Electrical supplies, lighting, smart-home and industrial equipment.',
    },
  });

  console.log(`Seeded ${categories.length} ABDI ELECTRIC catalog categories and base roles.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
