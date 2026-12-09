import test from 'node:test';
import assert from 'node:assert/strict';
import 'reflect-metadata';

const base = process.env.API_BASE_URL ?? 'http://127.0.0.1:4000/api/v1';
const origin = process.env.TEST_ORIGIN ?? 'http://localhost:3000';

async function call(path, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.origin !== false) headers.Origin = origin;

  const response = await fetch(`${base}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const raw = await response.text();
  let data = null;
  if (raw) {
    try { data = JSON.parse(raw); } catch { data = raw; }
  }
  const cookies = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie') ?? ''];
  return { status: response.status, data, cookies };
}

function cookiePair(cookies, name) {
  const cookie = cookies.find((value) => value.startsWith(`${name}=`));
  return cookie ? cookie.split(';', 1)[0] : null;
}

test('customer and admin commerce API flow works against PostgreSQL', async () => {
  const health = await call('/health/ready');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ready');

  const adminLogin = await call('/auth/login', {
    method: 'POST',
    body: {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.accessToken;
  assert.ok(adminToken);

  const brands = await call('/admin/products/brands', { token: adminToken });
  const categories = await call('/admin/products/categories', { token: adminToken });
  assert.equal(brands.status, 200);
  assert.equal(categories.status, 200);
  assert.ok(brands.data.some((brand) => brand.name === 'ABDI ELECTRIC'));
  assert.ok(categories.data.some((category) => category.slug === 'electrical-supplies'));

  const suffix = Date.now().toString();
  const slug = `ci-integration-${suffix}`;
  const product = await call('/admin/products', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'CI Integration Product',
      slug,
      description: 'A temporary product used by the automated API integration suite.',
      brandId: brands.data.find((brand) => brand.name === 'ABDI ELECTRIC').id,
      categoryIds: [categories.data.find((category) => category.slug === 'electrical-supplies').id],
      variants: [{
        sku: `CI-${suffix}`,
        title: 'Standard',
        attributes: {},
        price: 12345,
        currency: 'USD',
        weightGrams: 500,
        quantity: 10,
      }],
    },
  });
  assert.equal(product.status, 201);
  const productId = product.data.id;
  const variantId = product.data.variants[0].id;

  const { PrismaClient } = await import('@prisma/client');
  const { PrismaPg } = await import('@prisma/adapter-pg');
  const inventoryModule = await import('../apps/api/dist/inventory/inventory.service.js');
  const InventoryService = inventoryModule.InventoryService;
  assert.ok(InventoryService);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const inventory = new InventoryService(prisma);
    const committedReference = `integration-commit-${suffix}`;
    const firstReservation = await inventory.reserve(variantId, 2, committedReference);
    const repeatedReservation = await inventory.reserve(variantId, 2, committedReference);
    assert.equal(firstReservation.idempotent, false);
    assert.equal(repeatedReservation.idempotent, true);

    const firstCommit = await inventory.commit(variantId, 2, committedReference);
    const repeatedCommit = await inventory.commit(variantId, 2, committedReference);
    assert.equal(firstCommit.idempotent, false);
    assert.equal(repeatedCommit.idempotent, true);

    const releaseReference = `integration-release-${suffix}`;
    await inventory.reserve(variantId, 1, releaseReference);
    const firstRelease = await inventory.release(variantId, 1, releaseReference);
    const repeatedRelease = await inventory.release(variantId, 1, releaseReference);
    assert.equal(firstRelease.idempotent, false);
    assert.equal(repeatedRelease.idempotent, true);

    const raceReferences = [
      `integration-race-a-${suffix}`,
      `integration-race-b-${suffix}`,
    ];
    const race = await Promise.allSettled(
      raceReferences.map((reference) => inventory.reserve(variantId, 5, reference)),
    );
    const winner = race.findIndex((result) => result.status === 'fulfilled');
    assert.notEqual(winner, -1);
    assert.equal(race.filter((result) => result.status === 'fulfilled').length, 1);
    const loser = race.find((result) => result.status === 'rejected');
    assert.equal(loser.reason.getStatus(), 409);
    const lockedStock = await prisma.inventory.findUnique({ where: { variantId } });
    assert.equal(lockedStock.quantity, 8);
    assert.equal(lockedStock.reserved, 5);
    await inventory.release(variantId, 5, raceReferences[winner]);

    await assert.rejects(
      inventory.reserve(variantId, 9, `integration-insufficient-${suffix}`),
      (error) => error.getStatus?.() === 409,
    );
    const finalStock = await prisma.inventory.findUnique({ where: { variantId } });
    assert.equal(finalStock.quantity, 8);
    assert.equal(finalStock.reserved, 0);

    const rollbackProduct = await prisma.product.create({
      data: {
        name: 'CI Rollback Fixture',
        slug: `ci-rollback-${suffix}`,
        description: 'Draft-only fixture for multi-SKU reservation rollback testing.',
        status: 'DRAFT',
        variants: {
          create: [
            {
              id: `a-rollback-high-${suffix}`,
              sku: `CI-ROLLBACK-HIGH-${suffix}`,
              title: 'High stock',
              attributes: {},
              price: 100,
              currency: 'USD',
              weightGrams: 100,
              inventory: { create: { quantity: 5, reserved: 0 } },
            },
            {
              id: `z-rollback-low-${suffix}`,
              sku: `CI-ROLLBACK-LOW-${suffix}`,
              title: 'Low stock',
              attributes: {},
              price: 100,
              currency: 'USD',
              weightGrams: 100,
              inventory: { create: { quantity: 1, reserved: 0 } },
            },
          ],
        },
      },
      select: { variants: { select: { id: true } } },
    });
    const highStockVariantId = rollbackProduct.variants.find((variant) => variant.id.startsWith('a-rollback-high-')).id;
    const lowStockVariantId = rollbackProduct.variants.find((variant) => variant.id.startsWith('z-rollback-low-')).id;
    const rollbackReferenceA = `integration-rollback-a-${suffix}`;
    const rollbackReferenceB = `integration-rollback-b-${suffix}`;
    await assert.rejects(
      prisma.$transaction(async (tx) => {
        await inventory.reserveInTransaction(tx, highStockVariantId, 3, rollbackReferenceA);
        await inventory.reserveInTransaction(tx, lowStockVariantId, 2, rollbackReferenceB);
      }),
      (error) => error.getStatus?.() === 409,
    );
    const afterRollback = await prisma.inventory.findMany({
      where: { variantId: { in: [highStockVariantId, lowStockVariantId] } },
      orderBy: { variantId: 'asc' },
    });
    assert.equal(afterRollback.find((item) => item.variantId === highStockVariantId).quantity, 5);
    assert.equal(afterRollback.find((item) => item.variantId === highStockVariantId).reserved, 0);
    assert.equal(afterRollback.find((item) => item.variantId === lowStockVariantId).quantity, 1);
    assert.equal(afterRollback.find((item) => item.variantId === lowStockVariantId).reserved, 0);
    const rolledBackMovements = await prisma.inventoryMovement.count({
      where: {
        idempotencyKey: {
          in: [
            `${highStockVariantId}:RESERVATION:${rollbackReferenceA}`,
            `${lowStockVariantId}:RESERVATION:${rollbackReferenceB}`,
          ],
        },
      },
    });
    assert.equal(rolledBackMovements, 0);

    const lifecycleColumns = await prisma.$queryRaw`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'Order'
        AND column_name IN ('idempotencyKey', 'shippingAddressSnapshot', 'reservationExpiresAt')
      ORDER BY column_name
    `;
    assert.deepEqual(
      lifecycleColumns.map((column) => column.column_name),
      ['idempotencyKey', 'reservationExpiresAt', 'shippingAddressSnapshot'],
    );
    const lifecycleIndexes = await prisma.$queryRaw`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'Order'
        AND indexname IN ('Order_idempotencyKey_key', 'Order_status_reservationExpiresAt_idx')
      ORDER BY indexname
    `;
    assert.deepEqual(
      lifecycleIndexes.map((index) => index.indexname),
      ['Order_idempotencyKey_key', 'Order_status_reservationExpiresAt_idx'],
    );
  } finally {
    await prisma.$disconnect();
  }

  const published = await call(`/admin/products/${productId}/publish`, {
    method: 'POST', token: adminToken,
  });
  assert.equal(published.status, 200);
  assert.equal(published.data.status, 'PUBLISHED');

  const publicProduct = await call(`/products/${slug}`);
  assert.equal(publicProduct.status, 200);
  assert.equal(publicProduct.data.variants[0].inventory.available, 8);

  const guest = await call('/cart/guest');
  assert.equal(guest.status, 200);
  const guestCookie = cookiePair(guest.cookies, 'abdi_electric_guest_cart');
  assert.ok(guestCookie);
  assert.match(guest.cookies.join(';'), /HttpOnly/i);
  assert.match(guest.cookies.join(';'), /SameSite=Strict/i);

  const guestAdd = await call('/cart/guest/items', {
    method: 'POST',
    cookie: guestCookie,
    body: { variantId, quantity: 2 },
  });
  assert.equal(guestAdd.status, 200);
  assert.equal(guestAdd.data.items[0].quantity, 2);

  const customerEmail = `ci-customer-${suffix}@example.com`;
  const registration = await call('/auth/register', {
    method: 'POST',
    cookie: guestCookie,
    body: {
      email: customerEmail,
      password: 'Customer-Integration-123!',
      firstName: 'CI',
      lastName: 'Customer',
    },
  });
  assert.equal(registration.status, 201);
  const customerToken = registration.data.accessToken;
  const refreshCookie = cookiePair(registration.cookies, 'abdi_electric_refresh');
  assert.ok(customerToken);
  assert.ok(refreshCookie);
  assert.match(registration.cookies.join(';'), /HttpOnly/i);

  const duplicateEmail = `ci-register-race-${suffix}@example.com`;
  const duplicateRegistrations = await Promise.all([
    call('/auth/register', {
      method: 'POST',
      body: {
        email: duplicateEmail,
        password: 'Customer-Integration-123!',
        firstName: 'Concurrent',
        lastName: 'One',
      },
    }),
    call('/auth/register', {
      method: 'POST',
      body: {
        email: duplicateEmail,
        password: 'Customer-Integration-123!',
        firstName: 'Concurrent',
        lastName: 'Two',
      },
    }),
  ]);
  assert.deepEqual(
    duplicateRegistrations.map((result) => result.status).sort((a, b) => a - b),
    [201, 409],
  );
  assert.match(registration.cookies.join(';'), /SameSite=Strict/i);

  const profile = await call('/auth/me', { token: customerToken });
  assert.equal(profile.status, 200);
  assert.equal(profile.data.email, customerEmail);

  const customerCart = await call('/cart', { token: customerToken });
  assert.equal(customerCart.status, 200);
  assert.equal(customerCart.data.items.length, 1);
  assert.equal(customerCart.data.items[0].quantity, 2);
  assert.equal(customerCart.data.items[0].lineTotal, 24690);

  const concurrentCartAdds = await Promise.all([
    call('/cart/items', { method: 'POST', token: customerToken, body: { variantId, quantity: 1 } }),
    call('/cart/items', { method: 'POST', token: customerToken, body: { variantId, quantity: 1 } }),
  ]);
  assert.ok(concurrentCartAdds.every((result) => result.status === 200));
  const afterConcurrentAdds = await call('/cart', { token: customerToken });
  assert.equal(afterConcurrentAdds.data.items[0].quantity, 4);
  const resetCartQuantity = await call(`/cart/items/${variantId}`, {
    method: 'PATCH', token: customerToken, body: { quantity: 2 },
  });
  assert.equal(resetCartQuantity.status, 200);
  assert.equal(resetCartQuantity.data.items[0].quantity, 2);

  const address = await call('/addresses', {
    method: 'POST',
    token: customerToken,
    body: {
      label: 'CI test',
      recipient: 'CI Customer',
      line1: '1 Integration Test Street',
      city: 'Tehran',
      postalCode: '1234567890',
      countryCode: 'IR',
      phone: '+989120000000',
    },
  });
  assert.equal(address.status, 201);
  assert.equal(address.data.isDefault, true);

  const concurrentAddresses = await Promise.all([
    call('/addresses', {
      method: 'POST', token: customerToken,
      body: {
        label: 'CI concurrent A', recipient: 'CI Customer',
        line1: '2 Concurrent Address Street', city: 'Tehran',
        postalCode: '1234567891', countryCode: 'IR', isDefault: true,
      },
    }),
    call('/addresses', {
      method: 'POST', token: customerToken,
      body: {
        label: 'CI concurrent B', recipient: 'CI Customer',
        line1: '3 Concurrent Address Street', city: 'Tehran',
        postalCode: '1234567892', countryCode: 'IR', isDefault: true,
      },
    }),
  ]);
  assert.ok(concurrentAddresses.every((result) => result.status === 201));
  const defaultUpdates = await Promise.all(
    concurrentAddresses.map((result) => call(`/addresses/${result.data.id}`, {
      method: 'PATCH', token: customerToken, body: { isDefault: true },
    })),
  );
  assert.ok(defaultUpdates.every((result) => result.status === 200));
  let addressList = await call('/addresses', { token: customerToken });
  assert.equal(addressList.status, 200);
  assert.equal(addressList.data.filter((item) => item.isDefault).length, 1);
  const currentDefault = addressList.data.find((item) => item.isDefault);
  const removeDefault = await call(`/addresses/${currentDefault.id}`, {
    method: 'DELETE', token: customerToken,
  });
  assert.equal(removeDefault.status, 200);
  addressList = await call('/addresses', { token: customerToken });
  assert.equal(addressList.data.filter((item) => item.isDefault).length, 1);

  const preview = await call('/checkout/preview', {
    method: 'POST',
    token: customerToken,
    body: { addressId: address.data.id },
  });
  assert.equal(preview.status, 201);
  assert.equal(preview.data.subtotal, 24690);
  assert.equal(preview.data.totalWeightGrams, 1000);
  assert.equal(preview.data.orderCanBePlaced, false);

  const shipping = await call('/checkout/shipping-rates', {
    method: 'POST',
    token: customerToken,
    body: { addressId: address.data.id },
  });
  assert.equal(shipping.status, 503);

  const placementAttempt = await call('/checkout/orders', {
    method: 'POST',
    token: customerToken,
    body: {
      addressId: address.data.id,
      shippingServiceCode: 'CI-TEST-SERVICE',
      idempotencyKey: `ci-checkout-disabled-${suffix}`,
    },
  });
  assert.equal(placementAttempt.status, 503);
  const cartAfterDisabledPlacement = await call('/cart', { token: customerToken });
  assert.equal(cartAfterDisabledPlacement.data.items[0].quantity, 2);

  const saved = await call(`/wishlist/${productId}`, {
    method: 'POST', token: customerToken,
  });
  assert.equal(saved.status, 201);
  const wishlist = await call('/wishlist', { token: customerToken });
  assert.equal(wishlist.status, 200);
  assert.ok(wishlist.data.some((item) => item.productId === productId));

  const forbidden = await call('/admin/orders', { token: customerToken });
  assert.equal(forbidden.status, 403);
  const adminOrders = await call('/admin/orders', { token: adminToken });
  assert.equal(adminOrders.status, 200);
  assert.deepEqual(adminOrders.data, []);

  const lifecyclePrisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  let placedOrder;
  try {
    const customer = await lifecyclePrisma.user.findUnique({
      where: { email: customerEmail },
      select: { id: true },
    });
    assert.ok(customer);
    placedOrder = await lifecyclePrisma.order.create({
      data: {
        number: `AE-CI-${suffix}`,
        userId: customer.id,
        email: customerEmail,
        currency: 'USD',
        subtotal: 24690,
        grandTotal: 24690,
        shippingAddressId: address.data.id,
        shippingAddressSnapshot: {
          recipient: 'CI Customer',
          line1: '1 Integration Test Street',
          city: 'Tehran',
          postalCode: '1234567890',
          countryCode: 'IR',
        },
        idempotencyKey: `checkout-ci-${suffix}`,
        reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });
    await assert.rejects(
      lifecyclePrisma.order.create({
        data: {
          number: `AE-CI-DUP-${suffix}`,
          userId: customer.id,
          email: customerEmail,
          currency: 'USD',
          subtotal: 24690,
          grandTotal: 24690,
          idempotencyKey: `checkout-ci-${suffix}`,
        },
      }),
      (error) => error.code === 'P2002',
    );
  } finally {
    await lifecyclePrisma.$disconnect();
  }

  const orderDetail = await call(`/orders/${placedOrder.number}`, {
    token: customerToken,
  });
  assert.equal(orderDetail.status, 200);
  assert.equal(orderDetail.data.shippingAddressSnapshot.recipient, 'CI Customer');
  assert.equal(orderDetail.data.shippingAddressSnapshot.line1, '1 Integration Test Street');

  const rotated = await call('/auth/refresh', {
    method: 'POST', cookie: refreshCookie,
  });
  assert.equal(rotated.status, 200);
  const rotatedCookie = cookiePair(rotated.cookies, 'abdi_electric_refresh');
  assert.ok(rotatedCookie);

  const replayed = await call('/auth/refresh', {
    method: 'POST', cookie: refreshCookie,
  });
  assert.equal(replayed.status, 401);

  const logout = await call('/auth/logout', {
    method: 'POST', cookie: rotatedCookie,
  });
  assert.equal(logout.status, 200);

  const afterLogout = await call('/auth/refresh', {
    method: 'POST', cookie: rotatedCookie,
  });
  assert.equal(afterLogout.status, 401);
});
