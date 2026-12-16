import test from 'node:test';
import assert from 'node:assert/strict';
import { availableInventory, calculateOrderTotal, calculatePercentageDiscount, multiplyMoney } from '../packages/shared/dist/commerce.js';

test('money arithmetic uses integer minor units', () => {
  assert.equal(multiplyMoney(1299, 3), 3897);
  assert.equal(calculatePercentageDiscount(10001, 1250), 1250);
  assert.equal(calculateOrderTotal({ subtotal: 10000, discount: 1000, shipping: 500, tax: 760 }), 10260);
});
test('money arithmetic rejects invalid values', () => {
  assert.throws(() => multiplyMoney(10, 0), RangeError);
  assert.throws(() => calculatePercentageDiscount(100, 10001), RangeError);
  assert.throws(() => calculateOrderTotal({ subtotal: 100, discount: 101, shipping: 0, tax: 0 }), RangeError);
});
test('inventory availability never goes below zero', () => {
  assert.equal(availableInventory(12, 5), 7);
  assert.equal(availableInventory(0, 0), 0);
  assert.throws(() => availableInventory(3, 4), RangeError);
});

test('migration history covers every Prisma model', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  const migrationsUrl = new URL('../apps/api/prisma/migrations/', import.meta.url);
  const directories = await readdir(migrationsUrl, { withFileTypes: true });
  const migrationFiles = await Promise.all(
    directories.filter(entry => entry.isDirectory()).map(entry =>
      readFile(new URL(`${entry.name}/migration.sql`, migrationsUrl), 'utf8'),
    ),
  );
  const migration = migrationFiles.join('\n');
  const models = [...schema.matchAll(/^model\s+(\w+)\s*\{/gm)].map(match => match[1]);
  const tables = new Set([...migration.matchAll(/CREATE TABLE "([^"]+)"/g)].map(match => match[1]));
  assert.deepEqual(models.filter(model => !tables.has(model)), []);
});
test('guest cart migration enforces bounded quantities and opaque token storage', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612070002_guest_cart/migration.sql', import.meta.url), 'utf8');
  assert.match(migration, /"tokenHash" TEXT NOT NULL/);
  assert.match(migration, /"expiresAt" TIMESTAMP/);
  assert.match(migration, /CHECK \("quantity" >= 1 AND "quantity" <= 99\)/);
  assert.doesNotMatch(migration, /"token" TEXT/i);
});

test('address defaults are unique per customer', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612070003_address_default/migration.sql', import.meta.url), 'utf8');
  assert.match(migration, /CREATE UNIQUE INDEX "Address_single_default_per_user_key"/);
  assert.match(migration, /WHERE "isDefault" = TRUE/);
});

test('customer addresses receive a creation timestamp for stable ordering', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612070004_address_created_at/migration.sql', import.meta.url), 'utf8');
  assert.match(migration, /ADD COLUMN "createdAt" TIMESTAMP\(3\) NOT NULL DEFAULT CURRENT_TIMESTAMP/);
});

test('wishlist is authenticated, user-scoped and limited to published products', async () => {
  const { readFile } = await import('node:fs/promises');
  const service = await readFile(new URL('../apps/api/src/wishlist/wishlist.service.ts', import.meta.url), 'utf8');
  const controller = await readFile(new URL('../apps/api/src/wishlist/wishlist.controller.ts', import.meta.url), 'utf8');
  const robots = await readFile(new URL('../apps/web/src/app/robots.ts', import.meta.url), 'utf8');
  assert.match(controller, /@UseGuards\(AccessTokenGuard\)/);
  assert.match(service, /where: \{ userId, product: \{ status: 'PUBLISHED' \} \}/);
  assert.match(service, /where: \{ id: productId, status: 'PUBLISHED' \}/);
  assert.match(service, /userId_productId/);
  assert.match(service, /deleteMany\(\{ where: \{ userId, productId \} \}\)/);
  assert.match(robots, /'\/wishlist'/);
});

test('order history is customer-scoped and excludes payment secrets', async () => {
  const { readFile } = await import('node:fs/promises');
  const service = await readFile(new URL('../apps/api/src/orders/orders.service.ts', import.meta.url), 'utf8');
  const controller = await readFile(new URL('../apps/api/src/orders/orders.controller.ts', import.meta.url), 'utf8');
  assert.match(controller, /@UseGuards\(AccessTokenGuard\)/);
  assert.match(service, /where: \{ userId \}/);
  assert.match(service, /where: \{ userId, number \}/);
  assert.doesNotMatch(service, /rawEvent|providerReference/);
});

test('admin catalog mutations require ADMIN role and preserve inventory reservations', async () => {
  const { readFile } = await import('node:fs/promises');
  const controller = await readFile(new URL('../apps/api/src/admin/admin-products.controller.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/admin/admin-products.service.ts', import.meta.url), 'utf8');
  const seed = await readFile(new URL('../apps/api/prisma/seed.ts', import.meta.url), 'utf8');
  assert.match(controller, /@UseGuards\(AccessTokenGuard, RolesGuard\)/);
  assert.match(controller, /@Roles\('ADMIN'\)/);
  assert.match(service, />= "reserved"/);
  assert.match(service, /inventoryMovement.create/);
  assert.match(service, /auditLog.create/);
  assert.match(seed, /ADMIN_EMAIL/);
  assert.match(seed, /argon2\.argon2id/);
});

test('product variants store a non-negative shipping weight in grams', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612070005_variant_weight/migration.sql', import.meta.url), 'utf8');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(migration, /"weightGrams" INTEGER NOT NULL DEFAULT 0/);
  assert.match(schema, /weightGrams Int @default\(0\)/);
});

test('checkout preview validates ownership, stock and shipping weight without creating orders', async () => {
  const { readFile } = await import('node:fs/promises');
  const controller = await readFile(new URL('../apps/api/src/checkout/checkout.controller.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/checkout/checkout.service.ts', import.meta.url), 'utf8');
  const provider = await readFile(new URL('../apps/api/src/shipping/unconfigured-shipping.provider.ts', import.meta.url), 'utf8');
  assert.match(controller, /@UseGuards\(AccessTokenGuard\)/);
  assert.match(service, /where: \{ id: addressId, userId \}/);
  assert.match(service, /available < item.quantity/);
  assert.match(service, /variant.weightGrams/);
  assert.match(service, /this.shipping.quote/);
  const previewMethod = service.slice(service.indexOf('async preview('), service.indexOf('async shippingRates('));
  assert.doesNotMatch(previewMethod, /order\.create|reserveInTransaction/);
  assert.match(service, /async placeOrder\(/);
  assert.match(service, /CHECKOUT_ORDER_PLACEMENT_ENABLED/);
  assert.match(provider, /ServiceUnavailableException/);
});


test('customer address book supports editing existing addresses through the protected API', async () => {
  const { readFile } = await import('node:fs/promises');
  const component = await readFile(new URL('../apps/web/src/components/address-book.tsx', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/addresses/address.service.ts', import.meta.url), 'utf8');
  assert.match(component, /function startEdit\(address: CustomerAddress\)/);
  assert.match(component, /addressApi\.update\(editingId, form\)/);
  assert.match(component, /ذخیره تغییرات/);
  assert.match(service, /usedByOrder > 0 && changesAddressDetails/);
});


test('customer order detail route uses the authenticated customer-scoped order API', async () => {
  const { readFile } = await import('node:fs/promises');
  const route = await readFile(new URL('../apps/web/src/app/account/orders/[number]/page.tsx', import.meta.url), 'utf8');
  const component = await readFile(new URL('../apps/web/src/components/order-detail-view.tsx', import.meta.url), 'utf8');
  const client = await readFile(new URL('../apps/web/src/lib/store-api.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/orders/orders.service.ts', import.meta.url), 'utf8');
  assert.match(route, /OrderDetailView/);
  assert.match(component, /ordersApi\.get\(number/);
  assert.match(component, /status !== 'authenticated'/);
  assert.match(component, /safeTrackingUrl/);
  assert.match(client, /get: \(number: string, signal\?: AbortSignal\) => apiRequest<CustomerOrder>/);
  assert.match(service, /where: \{ userId, number \}/);
});

test('customer order list links to order detail pages', async () => {
  const { readFile } = await import('node:fs/promises');
  const component = await readFile(new URL('../apps/web/src/components/orders-view.tsx', import.meta.url), 'utf8');
  assert.match(component, /\/account\/orders\//);
  assert.match(component, /encodeURIComponent\(order\.number\)/);
});


test('inventory reservation lifecycle is reference-scoped, serialized and idempotent', async () => {
  const { readFile } = await import('node:fs/promises');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/inventory/inventory.service.ts', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612070006_inventory_idempotency/migration.sql', import.meta.url), 'utf8');
  assert.match(schema, /idempotencyKey String @unique @default\(cuid\(\)\)/);
  assert.match(service, /FOR UPDATE/);
  assert.match(service, /Matching reservation does not exist/);
  assert.match(service, /Reservation reference has already been used/);
  assert.match(service, /idempotent: true/);
  assert.match(migration, /UPDATE "InventoryMovement"[\s\S]*'legacy:' \|\| "id"/);
  assert.match(migration, /CREATE UNIQUE INDEX "InventoryMovement_idempotencyKey_key"/);
});


test('inventory database constraints preserve non-negative stock and reservation bounds', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612070007_inventory_invariants/migration.sql', import.meta.url), 'utf8');
  assert.match(migration, /"quantity" >= 0/);
  assert.match(migration, /"reserved" >= 0/);
  assert.match(migration, /"reserved" <= "quantity"/);
  assert.match(migration, /"lowStockThreshold" >= 0/);
  assert.equal((migration.match(/ADD CONSTRAINT/g) ?? []).length, 4);
});


test('admin order management is role-protected, bounded and excludes payment secrets', async () => {
  const { readFile } = await import('node:fs/promises');
  const controller = await readFile(new URL('../apps/api/src/admin/admin-orders.controller.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/admin/admin-orders.service.ts', import.meta.url), 'utf8');
  const module = await readFile(new URL('../apps/api/src/app.module.ts', import.meta.url), 'utf8');
  const client = await readFile(new URL('../apps/web/src/lib/store-api.ts', import.meta.url), 'utf8');
  const component = await readFile(new URL('../apps/web/src/components/admin-orders-panel.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../apps/web/src/app/admin/orders/page.tsx', import.meta.url), 'utf8');
  assert.match(controller, /@UseGuards\(AccessTokenGuard, RolesGuard\)/);
  assert.match(controller, /@Roles\('ADMIN'\)/);
  assert.match(controller, /@Controller\('admin\/orders'\)/);
  assert.match(service, /take: 100/);
  assert.match(service, /Invalid order status filter/);
  assert.doesNotMatch(service, /rawEvent|providerReference/);
  assert.match(module, /AdminOrdersController/);
  assert.match(module, /AdminOrdersService/);
  assert.match(client, /orders: \(status\?: string\) => apiRequest<AdminOrder\[\]>/);
  assert.match(component, /user\?\.roles\?\.includes\('ADMIN'\)/);
  assert.match(component, /adminApi\.orders\(status \|\| undefined\)/);
  assert.match(route, /AdminOrdersPanel/);
});


test('admin order detail endpoint returns fulfillment details without payment secrets', async () => {
  const { readFile } = await import('node:fs/promises');
  const controller = await readFile(new URL('../apps/api/src/admin/admin-orders.controller.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/admin/admin-orders.service.ts', import.meta.url), 'utf8');
  const client = await readFile(new URL('../apps/web/src/lib/store-api.ts', import.meta.url), 'utf8');
  const component = await readFile(new URL('../apps/web/src/components/admin-orders-panel.tsx', import.meta.url), 'utf8');
  assert.match(controller, /@Get\(':number'\)/);
  assert.match(controller, /this\.orders\.get\(number\)/);
  assert.match(service, /where: \{ number \}/);
  assert.match(service, /NotFoundException\('Order not found'\)/);
  assert.match(service, /items: \{[\s\S]*select: \{ id: true, sku: true, title: true, quantity: true, unitPrice: true, total: true \}/);
  assert.match(service, /shippingAddress: \{[\s\S]*recipient: true/);
  assert.doesNotMatch(service, /rawEvent|providerReference/);
  assert.match(client, /order: \(number: string\) => apiRequest<AdminOrderDetail>/);
  assert.match(component, /adminApi\.order\(number\)/);
  assert.match(component, /expandedOrder\.items\.map/);
  assert.match(service, /shippingAddressSnapshot: true/);
  assert.match(component, /shippingAddressSnapshot/);
  assert.match(component, /expandedAddress/);
});

test('checkout rejects unsafe cart arithmetic and malformed shipping provider rates', async () => {
  const { readFile } = await import('node:fs/promises');
  const service = await readFile(new URL('../apps/api/src/checkout/checkout.service.ts', import.meta.url), 'utf8');
  assert.match(service, /Number\.isSafeInteger\(variant\.price\)/);
  assert.match(service, /variant\.price < 0/);
  assert.match(service, /Number\.isSafeInteger\(lineTotal\)/);
  assert.match(service, /Number\.isSafeInteger\(lineWeight\)/);
  assert.match(service, /Number\.isSafeInteger\(subtotal\)/);
  assert.match(service, /Array\.isArray\(rates\)/);
  assert.match(service, /serviceCodes\.has\(rate\.serviceCode\.trim\(\)\)/);
  assert.match(service, /rate\.currency !== context\.currency/);
  assert.match(service, /rate\.estimatedDays < 1/);
  assert.match(service, /BadGatewayException\('Shipping provider returned an invalid or duplicate rate'\)/);
  const previewMethod = service.slice(service.indexOf('async preview('), service.indexOf('async shippingRates('));
  assert.doesNotMatch(previewMethod, /order\.create|reserveInTransaction/);
  assert.match(service, /reserveInTransaction\(tx, item\.variantId/);
  assert.match(service, /tx\.order\.create/);
  assert.match(service, /tx\.cartItem\.deleteMany/);
  assert.match(service, /requestFingerprint/);
});


test('account form validation matches the API email and registration password rules', async () => {
  const { readFile } = await import('node:fs/promises');
  const component = await readFile(new URL('../apps/web/src/components/account-panel.tsx', import.meta.url), 'utf8');
  const dto = await readFile(new URL('../apps/api/src/auth/auth.dto.ts', import.meta.url), 'utf8');
  assert.ok(component.includes(String.raw`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`));
  assert.doesNotMatch(component, /\\\\s/);
  assert.match(component, /mode === 'register' && password\.length < 12/);
  assert.match(dto, /@MinLength\(12\)/);
});

test('shipping adapter responses expose only the documented rate fields', async () => {
  const { readFile } = await import('node:fs/promises');
  const service = await readFile(new URL('../apps/api/src/checkout/checkout.service.ts', import.meta.url), 'utf8');
  const normalized = service.slice(service.indexOf('private async normalizedRates'), service.indexOf('private fingerprint'));
  assert.doesNotMatch(normalized, /\.\.\.rate/);
  assert.match(normalized, /serviceCode: rate\.serviceCode\.trim\(\)/);
  assert.match(normalized, /serviceName: rate\.serviceName\.trim\(\)/);
  assert.match(normalized, /amount: rate\.amount/);
  assert.match(normalized, /currency: rate\.currency/);
});


test('production storefront build receives public URLs and API pages render at runtime', async () => {
  const { readFile } = await import('node:fs/promises');
  const dockerfile = await readFile(new URL('../apps/web/Dockerfile', import.meta.url), 'utf8');
  const compose = await readFile(new URL('../compose.production.yaml', import.meta.url), 'utf8');
  const pages = [
    '../apps/web/src/app/page.tsx',
    '../apps/web/src/app/products/page.tsx',
    '../apps/web/src/app/products/[slug]/page.tsx',
    '../apps/web/src/app/sitemap.ts',
  ];
  assert.match(dockerfile, /ARG NEXT_PUBLIC_API_URL/);
  assert.match(dockerfile, /ARG NEXT_PUBLIC_SITE_URL/);
  assert.match(dockerfile, /ENV NEXT_PUBLIC_API_URL=\$NEXT_PUBLIC_API_URL/);
  assert.match(compose, /NEXT_PUBLIC_API_URL: \$\{NEXT_PUBLIC_API_URL:\?Set NEXT_PUBLIC_API_URL\}/);
  assert.match(compose, /NEXT_PUBLIC_SITE_URL: \$\{NEXT_PUBLIC_SITE_URL:\?Set NEXT_PUBLIC_SITE_URL\}/);
  for (const path of pages) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /export const dynamic = 'force-dynamic'/);
  }
});

test('reverse proxy trust depth is configured before throttling requests', async () => {
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../apps/api/src/main.ts', import.meta.url), 'utf8');
  const compose = await readFile(new URL('../compose.production.yaml', import.meta.url), 'utf8');
  const nginx = await readFile(new URL('../infra/nginx/default.conf', import.meta.url), 'utf8');
  assert.match(main, /set\('trust proxy', trustProxyHops\)/);
  assert.match(compose, /TRUST_PROXY_HOPS: \$\{TRUST_PROXY_HOPS:-1\}/);
  assert.match(nginx, /proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for/);
});

test('admin stock adjustments lock inventory before calculating movement deltas', async () => {
  const { readFile } = await import('node:fs/promises');
  const service = await readFile(new URL('../apps/api/src/admin/admin-products.service.ts', import.meta.url), 'utf8');
  const lock = service.indexOf('FOR UPDATE');
  const previous = service.indexOf('const previousQuantity = lockedInventory.quantity');
  const update = service.indexOf('UPDATE "Inventory"', previous);
  assert.ok(lock >= 0 && previous > lock && update > previous);
});

test('admin price DTO cannot exceed PostgreSQL integer storage', async () => {
  const { readFile } = await import('node:fs/promises');
  const dto = await readFile(new URL('../apps/api/src/admin/admin-products.dto.ts', import.meta.url), 'utf8');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(dto, /@Max\(2_147_483_647\)/);
  assert.match(schema, /price Int\n/);
});

test('public catalog query parameters have bounded lengths and page range', async () => {
  const { readFile } = await import('node:fs/promises');
  const controller = await readFile(new URL('../apps/api/src/products/products.controller.ts', import.meta.url), 'utf8');
  assert.match(controller, /@MaxLength\(120\) q\?: string/);
  assert.match(controller, /@MaxLength\(100\) category\?: string/);
  assert.match(controller, /@Max\(10000\) page = 1/);
});

test('product image inputs require HTTPS and external product images avoid optimizer host mismatch', async () => {
  const { readFile } = await import('node:fs/promises');
  const dto = await readFile(new URL('../apps/api/src/admin/admin-products.dto.ts', import.meta.url), 'utf8');
  const productPage = await readFile(new URL('../apps/web/src/app/products/[slug]/page.tsx', import.meta.url), 'utf8');
  const listing = await readFile(new URL('../apps/web/src/app/products/page.tsx', import.meta.url), 'utf8');
  const wishlist = await readFile(new URL('../apps/web/src/components/wishlist-view.tsx', import.meta.url), 'utf8');
  assert.match(dto, /protocols: \['https'\]/);
  assert.match(productPage, /unoptimized/);
  assert.match(listing, /unoptimized/);
  assert.match(wishlist, /unoptimized/);
});


test('money calculations retain exact integer results near the safe-integer boundary', () => {
  const subtotal = 9007199254740001;
  const expectedDiscount = Number((BigInt(subtotal) * 9999n) / 10000n);
  assert.equal(calculatePercentageDiscount(subtotal, 9999), expectedDiscount);
  assert.throws(() => calculateOrderTotal({
    subtotal: Number.MAX_SAFE_INTEGER, discount: 0, shipping: 1, tax: 0,
  }), RangeError);
});

test('money formatting respects ISO currency minor-unit precision', async () => {
  const { formatMoney } = await import('../packages/shared/dist/commerce.js');
  assert.equal(formatMoney({ amount: 1234, currency: 'USD' }, 'en-US'), '$12.34');
  assert.equal(formatMoney({ amount: 1234, currency: 'JPY' }, 'en-US'), '¥1,234');
});


test('Prisma 7 uses the PostgreSQL adapter for API, seed and integration clients', async () => {
  const { readFile } = await import('node:fs/promises');
  const [apiPackage, schema, config, service, seed, integration, dockerfile] = await Promise.all([
    readFile(new URL('../apps/api/package.json', import.meta.url), 'utf8'),
    readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8'),
    readFile(new URL('../apps/api/prisma.config.ts', import.meta.url), 'utf8'),
    readFile(new URL('../apps/api/src/prisma.service.ts', import.meta.url), 'utf8'),
    readFile(new URL('../apps/api/prisma/seed.ts', import.meta.url), 'utf8'),
    readFile(new URL('./api.integration.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../apps/api/Dockerfile', import.meta.url), 'utf8'),
  ]);
  const pkg = JSON.parse(apiPackage);
  assert.equal(pkg.dependencies.prisma, '7.10.1');
  assert.equal(pkg.dependencies['@prisma/client'], '7.10.1');
  assert.equal(pkg.dependencies['@prisma/adapter-pg'], '7.10.1');
  assert.ok(pkg.dependencies.tsx);
  assert.match(schema, /datasource db \{\s*provider = "postgresql"/);
  assert.doesNotMatch(schema, /url\s*=\s*env\("DATABASE_URL"\)/);
  assert.match(config, /datasource:\s*\{\s*url: env\('DATABASE_URL'\)/);
  assert.match(service, /new PrismaPg\(/);
  assert.match(seed, /new PrismaPg\(/);
  assert.match(integration, /new PrismaPg\(/);
  assert.match(dockerfile, /ARG DATABASE_URL=/);
});

test('administrator seeding cannot silently promote a customer account', async () => {
  const { readFile } = await import('node:fs/promises');
  const seed = await readFile(new URL('../apps/api/prisma/seed.ts', import.meta.url), 'utf8');
  assert.match(seed, /existingAdmin\.roles\.some/);
  assert.match(seed, /belongs to a non-admin account/);
  assert.match(seed, /session\.updateMany/);
  assert.match(seed, /revokedAt: new Date\(\)/);
});

test('production containers run unprivileged and wait for service readiness', async () => {
  const { readFile } = await import('node:fs/promises');
  const apiDockerfile = await readFile(new URL('../apps/api/Dockerfile', import.meta.url), 'utf8');
  const webDockerfile = await readFile(new URL('../apps/web/Dockerfile', import.meta.url), 'utf8');
  const compose = await readFile(new URL('../compose.production.yaml', import.meta.url), 'utf8');
  assert.match(apiDockerfile, /USER node/);
  assert.match(webDockerfile, /USER node/);
  assert.match(compose, /service_healthy/);
  assert.match(compose, /healthcheck:/);
  assert.match(compose, /profiles: \["seed"\]/);
});

test('storefront money formatting uses currency-specific minor-unit precision', async () => {
  const { readFile } = await import('node:fs/promises');
  const money = await readFile(new URL('../apps/web/src/lib/money.ts', import.meta.url), 'utf8');
  const pages = [
    '../apps/web/src/app/page.tsx',
    '../apps/web/src/app/products/page.tsx',
    '../apps/web/src/app/products/[slug]/page.tsx',
    '../apps/web/src/components/cart-view.tsx',
    '../apps/web/src/components/checkout-view.tsx',
    '../apps/web/src/components/orders-view.tsx',
    '../apps/web/src/components/order-detail-view.tsx',
    '../apps/web/src/components/wishlist-view.tsx',
    '../apps/web/src/components/admin-orders-panel.tsx',
    '../apps/web/src/components/admin-catalog-panel.tsx',
  ];
  assert.match(money, /resolvedOptions\(\)\.maximumFractionDigits/);
  assert.match(money, /majorCurrencyAmount/);
  assert.match(money, /isIntlCurrencyCode/);
  for (const path of pages) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /formatStoreMoney/);
    assert.doesNotMatch(source, /amount\s*\/\s*100/);
  }
});


test('database, admin form and storefront share the IRT default currency convention', async () => {
  const { readFile } = await import('node:fs/promises');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../apps/api/prisma/migrations/202612080001_variant_currency_default_irt/migration.sql', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/admin/admin-products.service.ts', import.meta.url), 'utf8');
  const form = await readFile(new URL('../apps/web/src/components/admin-catalog-panel.tsx', import.meta.url), 'utf8');
  assert.match(schema, /currency String @default\("IRT"\)/);
  assert.match(migration, /ALTER COLUMN "currency" SET DEFAULT 'IRT'/);
  assert.match(service, /currency: variant\.currency \?\? 'IRT'/);
  assert.match(form, /currency: 'IRT'/);
  assert.match(form, /قیمت \(واحد خرد ارز\)/);
});


test('payment webhook infrastructure verifies raw signatures and deduplicates provider events', async () => {
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../apps/api/src/main.ts', import.meta.url), 'utf8');
  const controller = await readFile(new URL('../apps/api/src/payments/payment-webhook.controller.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/payments/payment-webhook.service.ts', import.meta.url), 'utf8');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(main, /rawBody: true/);
  assert.match(controller, /x-payment-signature/);
  assert.match(controller, /request\.rawBody/);
  assert.match(service, /verifyWebhook\(rawBody, signature\)/);
  assert.match(service, /Payment event identifier was reused with different event data/);
  assert.match(service, /processPendingForPayment/);
  assert.match(schema, /@@unique\(\[provider,eventId\]\)/);
  assert.match(schema, /PAYMENT_REVIEW/);
});


test('reservation expiry uses durable leases and provider reconciliation before releasing stock', async () => {
  const { readFile } = await import('node:fs/promises');
  const worker = await readFile(new URL('../apps/api/src/orders/order-reservation-expiry.service.ts', import.meta.url), 'utf8');
  const provider = await readFile(new URL('../apps/api/src/payments/payment-provider.ts', import.meta.url), 'utf8');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(worker, /reservationLeaseUntil/);
  assert.match(worker, /provider\.getIntent/);
  assert.match(worker, /provider\.cancelIntent/);
  assert.match(worker, /reconcileProviderState/);
  assert.match(worker, /ORDER_RESERVATION_EXPIRY_ENABLED/);
  assert.match(provider, /getIntent\(/);
  assert.match(provider, /cancelIntent\(/);
  assert.match(schema, /reservationLeaseUntil DateTime\?/);
});


test('production checkout gates are explicit, disabled by default and passed into the API container', async () => {
  const { readFile } = await import('node:fs/promises');
  const checkout = await readFile(new URL('../apps/api/src/checkout/checkout.service.ts', import.meta.url), 'utf8');
  const compose = await readFile(new URL('../compose.production.yaml', import.meta.url), 'utf8');
  const env = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
  assert.match(checkout, /CURRENCY_POLICY_APPROVED === 'true'/);
  assert.match(checkout, /TAX_POLICY_APPROVED === 'true'/);
  assert.match(compose, /CHECKOUT_ORDER_PLACEMENT_ENABLED: \$\{CHECKOUT_ORDER_PLACEMENT_ENABLED:-false\}/);
  assert.match(compose, /PAYMENT_WEBHOOKS_ENABLED: \$\{PAYMENT_WEBHOOKS_ENABLED:-false\}/);
  assert.match(compose, /ORDER_RESERVATION_EXPIRY_ENABLED: \$\{ORDER_RESERVATION_EXPIRY_ENABLED:-false\}/);
  assert.match(compose, /CURRENCY_POLICY_APPROVED: \$\{CURRENCY_POLICY_APPROVED:-false\}/);
  assert.match(env, /CURRENCY_POLICY_APPROVED=false/);
  assert.match(env, /TAX_POLICY_APPROVED=false/);
});


test('admin fulfillment requires valid state transitions and auditable tracking data', async () => {
  const { readFile } = await import('node:fs/promises');
  const controller = await readFile(new URL('../apps/api/src/admin/admin-orders.controller.ts', import.meta.url), 'utf8');
  const service = await readFile(new URL('../apps/api/src/admin/admin-orders.service.ts', import.meta.url), 'utf8');
  const dto = await readFile(new URL('../apps/api/src/admin/admin-order-status.dto.ts', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../apps/web/src/components/admin-orders-panel.tsx', import.meta.url), 'utf8');
  assert.match(controller, /@Roles\('ADMIN'\)/);
  assert.match(controller, /@Patch\(':number\/status'\)/);
  assert.match(service, /order\.status === 'PAID' && input\.status === 'PROCESSING'/);
  assert.match(service, /order\.status === 'PROCESSING' && input\.status === 'SHIPPED'/);
  assert.match(service, /order\.status === 'SHIPPED' && input\.status === 'DELIVERED'/);
  assert.match(service, /ORDER_STATUS_CHANGED/);
  assert.match(service, /trackingUrl\.protocol !== 'https:'/);
  assert.match(dto, /@IsUrl\(\{ protocols: \['https'\]/);
  assert.match(ui, /updateFulfillment\('SHIPPED'\)/);
});


test('orders preserve the selected shipping service label independently of provider catalog changes', async () => {
  const { readFile } = await import('node:fs/promises');
  const schema = await readFile(new URL('../apps/api/prisma/schema.prisma', import.meta.url), 'utf8');
  const checkout = await readFile(new URL('../apps/api/src/checkout/checkout.service.ts', import.meta.url), 'utf8');
  const customerOrders = await readFile(new URL('../apps/api/src/orders/orders.service.ts', import.meta.url), 'utf8');
  const adminOrders = await readFile(new URL('../apps/api/src/admin/admin-orders.service.ts', import.meta.url), 'utf8');
  assert.match(schema, /shippingServiceName String\?/);
  assert.match(checkout, /shippingServiceName: selectedRate\.serviceName/);
  assert.match(checkout, /shippingServiceName,/);
  assert.match(customerOrders, /shippingServiceName: true/);
  assert.match(adminOrders, /shippingServiceName: true/);
});
