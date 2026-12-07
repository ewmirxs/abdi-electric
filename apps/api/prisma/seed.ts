import { config } from 'dotenv';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';

config({ path: resolve(process.cwd(), '../../.env') });
config({ path: resolve(process.cwd(), '.env') });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL must be configured');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 2, connectionTimeoutMillis: 5000 }),
});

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
  // Keep legacy records for referential integrity, but hide the former demo product.
  await prisma.product.updateMany({
    where: { slug: 'minimal-weekender' },
    data: { status: 'DRAFT' },
  });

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


  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD to bootstrap an administrator.');
  }
  if (adminEmail && adminPassword) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) throw new Error('ADMIN_EMAIL must be a valid email address.');
    if (adminPassword.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminEmail },
      select: {
        id: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    if (existingAdmin && !existingAdmin.roles.some(({ role }) => role.name === 'ADMIN')) {
      throw new Error('ADMIN_EMAIL belongs to a non-admin account. Use a dedicated administrator email.');
    }

    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
    });
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          email: adminEmail,
          passwordHash,
          firstName: process.env.ADMIN_FIRST_NAME?.trim() || 'Store',
          lastName: process.env.ADMIN_LAST_NAME?.trim() || 'Administrator',
          roles: { create: { roleId: adminRole.id } },
        },
      });
    } else {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: existingAdmin.id },
          data: { passwordHash, status: 'ACTIVE' },
        }),
        prisma.session.updateMany({
          where: { userId: existingAdmin.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
    }
    console.log(`Bootstrapped administrator account: ${adminEmail}`);
  }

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
