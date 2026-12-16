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
  if (options.signature) headers['x-payment-signature'] = options.signature;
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

  // First add must create the guest cart even when the visitor never opened /cart first.
  const firstGuestAdd = await call('/cart/guest/items', {
    method: 'POST',
    body: { variantId, quantity: 1 },
  });
  assert.equal(firstGuestAdd.status, 200);
  const guestCookie = cookiePair(firstGuestAdd.cookies, 'abdi_electric_guest_cart');
  assert.ok(guestCookie);
  assert.equal(firstGuestAdd.data.items[0].quantity, 1);
  assert.match(firstGuestAdd.cookies.join(';'), /HttpOnly/i);
  assert.match(firstGuestAdd.cookies.join(';'), /SameSite=Strict/i);

  const guest = await call('/cart/guest', { cookie: guestCookie });
  assert.equal(guest.status, 200);
  assert.equal(guest.data.items[0].quantity, 1);

  const guestAdd = await call('/cart/guest/items', {
    method: 'POST',
    cookie: guestCookie,
    body: { variantId, quantity: 2 },
  });
  assert.equal(guestAdd.status, 200);
  assert.equal(guestAdd.data.items[0].quantity, 3);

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
  assert.equal(customerCart.data.items[0].quantity, 3);
  assert.equal(customerCart.data.items[0].lineTotal, 37035);

  const concurrentCartAdds = await Promise.all([
    call('/cart/items', { method: 'POST', token: customerToken, body: { variantId, quantity: 1 } }),
    call('/cart/items', { method: 'POST', token: customerToken, body: { variantId, quantity: 1 } }),
  ]);
  assert.ok(concurrentCartAdds.every((result) => result.status === 200));
  const afterConcurrentAdds = await call('/cart', { token: customerToken });
  assert.equal(afterConcurrentAdds.data.items[0].quantity, 5);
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

  const unconfiguredWebhook = await call('/payments/webhook', {
    method: 'POST', body: { event: 'ci-test' }, signature: 'ci-test-signature',
  });
  assert.equal(unconfiguredWebhook.status, 503);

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

  // Exercise the real order-placement transaction with deterministic provider fakes.
  // The running API remains fail-closed; only this isolated service instance gets test gates.
  const checkoutPrisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const previousCheckoutGates = {
    placement: process.env.CHECKOUT_ORDER_PLACEMENT_ENABLED,
    webhooks: process.env.PAYMENT_WEBHOOKS_ENABLED,
    expiry: process.env.ORDER_RESERVATION_EXPIRY_ENABLED,
    currency: process.env.CURRENCY_POLICY_APPROVED,
    tax: process.env.TAX_POLICY_APPROVED,
  };
  let paymentIntentCalls = 0;
  let selectedServiceName = 'CI Ground';
  const paymentIntents = new Map();
  const placementPaymentProvider = {
    name: 'ci-placement-payment',
    async createIntent(input) {
      paymentIntentCalls += 1;
      if (!paymentIntents.has(input.idempotencyKey)) {
        paymentIntents.set(input.idempotencyKey, { id: `ci-intent-${suffix}`, status: 'PENDING' });
      }
      return paymentIntents.get(input.idempotencyKey);
    },
    async verifyWebhook() { throw new Error('Not used in checkout placement integration'); },
    async getIntent() { throw new Error('Not used in checkout placement integration'); },
    async cancelIntent() { throw new Error('Not used in checkout placement integration'); },
    async refund() { throw new Error('Not used in checkout placement integration'); },
  };
  const placementShippingProvider = {
    name: 'ci-placement-shipping',
    async quote(input) {
      return [{ serviceCode: 'CI-GROUND', serviceName: selectedServiceName, amount: 500, currency: input.currency, estimatedDays: 3 }];
    },
  };
  let checkoutPlacedOrder;
  try {
    process.env.CHECKOUT_ORDER_PLACEMENT_ENABLED = 'true';
    process.env.PAYMENT_WEBHOOKS_ENABLED = 'true';
    process.env.ORDER_RESERVATION_EXPIRY_ENABLED = 'true';
    process.env.CURRENCY_POLICY_APPROVED = 'true';
    process.env.TAX_POLICY_APPROVED = 'true';
    const InventoryService = (await import('../apps/api/dist/inventory/inventory.service.js')).InventoryService;
    const CheckoutService = (await import('../apps/api/dist/checkout/checkout.service.js')).CheckoutService;
    const PaymentWebhookService = (await import('../apps/api/dist/payments/payment-webhook.service.js')).PaymentWebhookService;
    const placementInventory = new InventoryService(checkoutPrisma);
    const placementWebhooks = new PaymentWebhookService(checkoutPrisma, placementInventory, placementPaymentProvider);
    const checkout = new CheckoutService(
      checkoutPrisma,
      placementInventory,
      placementShippingProvider,
      placementPaymentProvider,
      placementWebhooks,
    );
    const customer = await checkoutPrisma.user.findUnique({ where: { email: customerEmail }, select: { id: true } });
    assert.ok(customer);
    const beforePlacement = await checkoutPrisma.cart.findUnique({
      where: { userId: customer.id },
      include: { items: { include: { variant: { include: { inventory: true } } } } },
    });
    assert.equal(beforePlacement.items.length, 1);
    const variantIdForPlacement = beforePlacement.items[0].variantId;
    const requestedQuantity = beforePlacement.items[0].quantity;
    const stockBeforePlacement = await checkoutPrisma.inventory.findUnique({ where: { variantId: variantIdForPlacement } });
    const placementInput = {
      addressId: address.data.id,
      shippingServiceCode: 'CI-GROUND',
      idempotencyKey: `ci-real-checkout-${suffix}`,
    };

    const firstPlacement = await checkout.placeOrder(customer.id, placementInput);
    assert.ok(firstPlacement.order?.number);
    assert.equal(firstPlacement.order.status, 'PAYMENT_PENDING');
    assert.equal(firstPlacement.payment.status, 'INITIATED');
    checkoutPlacedOrder = await checkoutPrisma.order.findUnique({
      where: { number: firstPlacement.order.number },
      include: { items: true, payments: true },
    });
    assert.equal(checkoutPlacedOrder.items.length, 1);
    assert.equal(checkoutPlacedOrder.items[0].quantity, requestedQuantity);
    assert.equal(checkoutPlacedOrder.shippingAddressSnapshot.recipient, 'CI Customer');
    assert.equal(checkoutPlacedOrder.shippingServiceCode, 'CI-GROUND');
    assert.equal(checkoutPlacedOrder.shippingServiceName, 'CI Ground');
    assert.equal(checkoutPlacedOrder.payments.length, 1);
    const stockAfterPlacement = await checkoutPrisma.inventory.findUnique({ where: { variantId: variantIdForPlacement } });
    assert.equal(stockAfterPlacement.reserved, stockBeforePlacement.reserved + requestedQuantity);
    const cartAfterPlacement = await checkoutPrisma.cart.findUnique({
      where: { userId: customer.id }, include: { items: true },
    });
    assert.equal(cartAfterPlacement.items.length, 0);

    const replay = await checkout.placeOrder(customer.id, placementInput);
    assert.equal(replay.order.number, firstPlacement.order.number);
    selectedServiceName = 'CI Ground Renamed';
    const replayAfterProviderLabelChange = await checkout.placeOrder(customer.id, placementInput);
    assert.equal(replayAfterProviderLabelChange.order.number, firstPlacement.order.number);
    const immutableShippingSnapshot = await checkoutPrisma.order.findUnique({
      where: { id: checkoutPlacedOrder.id },
      select: { shippingServiceName: true },
    });
    assert.equal(immutableShippingSnapshot.shippingServiceName, 'CI Ground');
    assert.equal(await checkoutPrisma.order.count({ where: { idempotencyKey: placementInput.idempotencyKey } }), 1);
    assert.equal(await checkoutPrisma.payment.count({ where: { orderId: checkoutPlacedOrder.id } }), 1);
    const stockAfterReplays = await checkoutPrisma.inventory.findUnique({ where: { variantId: variantIdForPlacement } });
    assert.equal(stockAfterReplays.reserved, stockBeforePlacement.reserved + requestedQuantity);
    assert.equal(paymentIntentCalls, 3);
    await assert.rejects(
      checkout.placeOrder(customer.id, { ...placementInput, shippingServiceCode: 'CI-OTHER' }),
      (error) => error.getStatus?.() === 409,
    );
    for (const item of checkoutPlacedOrder.items) {
      await placementInventory.release(item.variantId, item.quantity, checkoutPlacedOrder.id);
    }
    await checkoutPrisma.order.delete({ where: { id: checkoutPlacedOrder.id } });
  } finally {
    const gateEntries = [
      ['CHECKOUT_ORDER_PLACEMENT_ENABLED', previousCheckoutGates.placement],
      ['PAYMENT_WEBHOOKS_ENABLED', previousCheckoutGates.webhooks],
      ['ORDER_RESERVATION_EXPIRY_ENABLED', previousCheckoutGates.expiry],
      ['CURRENCY_POLICY_APPROVED', previousCheckoutGates.currency],
      ['TAX_POLICY_APPROVED', previousCheckoutGates.tax],
    ];
    for (const [key, value] of gateEntries) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await checkoutPrisma.$disconnect();
  }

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
        shippingServiceCode: 'CI-TEST-ECONOMY',
        shippingServiceName: 'CI Economy Delivery',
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
  assert.equal(orderDetail.data.shippingServiceCode, 'CI-TEST-ECONOMY');
  assert.equal(orderDetail.data.shippingServiceName, 'CI Economy Delivery');

  const webhookPrisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const InventoryService = (await import('../apps/api/dist/inventory/inventory.service.js')).InventoryService;
    const PaymentWebhookService = (await import('../apps/api/dist/payments/payment-webhook.service.js')).PaymentWebhookService;
    const webhookInventory = new InventoryService(webhookPrisma);
    const fakeProvider = {
      name: 'ci-payment',
      verifyWebhook: async (rawBody, signature) => {
        if (signature !== 'ci-valid-signature') throw new Error('Invalid CI webhook signature');
        return JSON.parse(rawBody.toString('utf8'));
      },
    };
    const webhooks = new PaymentWebhookService(webhookPrisma, webhookInventory, fakeProvider);

    const successReference = `ci-success-payment-${suffix}`;
    const successOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-SUCCESS-${suffix}`,
        userId: (await webhookPrisma.user.findUnique({ where: { email: customerEmail }, select: { id: true } })).id,
        email: customerEmail,
        status: 'PAYMENT_PENDING',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        shippingAddressId: address.data.id,
        shippingAddressSnapshot: {
          recipient: 'CI Customer', line1: '1 Integration Test Street',
          city: 'Tehran', postalCode: '1234567890', countryCode: 'IR',
        },
        idempotencyKey: `ci-success-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: fakeProvider.name,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: successReference,
          },
        },
      },
      include: { payments: true },
    });
    await webhookInventory.reserve(variantId, 1, successOrder.id);
    const successEvent = {
      eventId: `ci-event-success-${suffix}`,
      paymentReference: `ci-intent-success-${suffix}`,
      status: 'SUCCEEDED',
      amount: 12345,
      currency: 'USD',
    };
    const pendingWebhook = await webhooks.handle(Buffer.from(JSON.stringify(successEvent)), 'ci-valid-signature');
    assert.equal(pendingWebhook.processed, false);
    await webhookPrisma.payment.update({
      where: { id: successOrder.payments[0].id },
      data: { providerReference: successEvent.paymentReference },
    });
    const reconciled = await webhooks.processPendingForPayment(successOrder.payments[0].id);
    assert.equal(reconciled.processed, 1);
    const paidOrder = await webhookPrisma.order.findUnique({ where: { id: successOrder.id } });
    const paidPayment = await webhookPrisma.payment.findUnique({ where: { id: successOrder.payments[0].id } });
    assert.equal(paidOrder.status, 'PAID');
    assert.equal(paidPayment.status, 'SUCCEEDED');
    const stockAfterSuccess = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(stockAfterSuccess.quantity, 7);
    assert.equal(stockAfterSuccess.reserved, 0);

    const duplicateSuccess = await webhooks.handle(Buffer.from(JSON.stringify(successEvent)), 'ci-valid-signature');
    assert.equal(duplicateSuccess.duplicate, true);
    const lateFailureEvent = { ...successEvent, eventId: `ci-event-late-failure-${suffix}`, status: 'FAILED' };
    await webhooks.handle(Buffer.from(JSON.stringify(lateFailureEvent)), 'ci-valid-signature');
    const afterLateFailure = await webhookPrisma.order.findUnique({ where: { id: successOrder.id } });
    assert.equal(afterLateFailure.status, 'PAID');

    const beginFulfillment = await call(`/admin/orders/${successOrder.number}/status`, {
      method: 'PATCH', token: adminToken, body: { status: 'PROCESSING' },
    });
    assert.equal(beginFulfillment.status, 200);
    const shipWithoutTracking = await call(`/admin/orders/${successOrder.number}/status`, {
      method: 'PATCH', token: adminToken, body: { status: 'SHIPPED' },
    });
    assert.equal(shipWithoutTracking.status, 400);
    const shipWithUnsafeUrl = await call(`/admin/orders/${successOrder.number}/status`, {
      method: 'PATCH', token: adminToken,
      body: { status: 'SHIPPED', carrier: 'CI Carrier', trackingNumber: 'CI-TRACK-1', trackingUrl: 'http://tracking.invalid/1' },
    });
    assert.equal(shipWithUnsafeUrl.status, 400);
    const shipped = await call(`/admin/orders/${successOrder.number}/status`, {
      method: 'PATCH', token: adminToken,
      body: { status: 'SHIPPED', carrier: 'CI Carrier', trackingNumber: 'CI-TRACK-1', trackingUrl: 'https://tracking.invalid/1' },
    });
    assert.equal(shipped.status, 200);
    const delivered = await call(`/admin/orders/${successOrder.number}/status`, {
      method: 'PATCH', token: adminToken, body: { status: 'DELIVERED' },
    });
    assert.equal(delivered.status, 200);
    const invalidFulfillmentTransition = await call(`/admin/orders/${successOrder.number}/status`, {
      method: 'PATCH', token: adminToken, body: { status: 'PROCESSING' },
    });
    assert.equal(invalidFulfillmentTransition.status, 409);
    const fulfilledOrder = await webhookPrisma.order.findUnique({ where: { id: successOrder.id } });
    assert.equal(fulfilledOrder.status, 'DELIVERED');
    const deliveredShipment = await webhookPrisma.shipment.findFirst({ where: { orderId: successOrder.id } });
    assert.equal(deliveredShipment.status, 'DELIVERED');
    assert.ok(deliveredShipment.deliveredAt);

    const failedReference = `ci-failed-payment-${suffix}`;
    const failedOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-FAILED-${suffix}`,
        userId: successOrder.userId,
        email: customerEmail,
        status: 'PAYMENT_PENDING',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        shippingAddressId: address.data.id,
        shippingAddressSnapshot: {
          recipient: 'CI Customer', line1: '1 Integration Test Street',
          city: 'Tehran', postalCode: '1234567890', countryCode: 'IR',
        },
        idempotencyKey: `ci-failed-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: fakeProvider.name,
            providerReference: `ci-intent-failed-${suffix}`,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: failedReference,
          },
        },
      },
      include: { payments: true },
    });
    await webhookInventory.reserve(variantId, 1, failedOrder.id);
    const failedEvent = {
      eventId: `ci-event-failed-${suffix}`,
      paymentReference: `ci-intent-failed-${suffix}`,
      status: 'FAILED',
      amount: 12345,
      currency: 'USD',
    };
    await webhooks.handle(Buffer.from(JSON.stringify(failedEvent)), 'ci-valid-signature');
    const cancelledOrder = await webhookPrisma.order.findUnique({ where: { id: failedOrder.id } });
    const failedPayment = await webhookPrisma.payment.findUnique({ where: { id: failedOrder.payments[0].id } });
    assert.equal(cancelledOrder.status, 'CANCELLED');
    assert.equal(failedPayment.status, 'FAILED');
    const stockAfterFailure = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(stockAfterFailure.quantity, 7);
    assert.equal(stockAfterFailure.reserved, 0);

    const refundOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-REFUND-${suffix}`,
        userId: successOrder.userId,
        email: customerEmail,
        status: 'PAYMENT_PENDING',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        shippingAddressId: address.data.id,
        shippingAddressSnapshot: {
          recipient: 'CI Customer', line1: '1 Integration Test Street',
          city: 'Tehran', postalCode: '1234567890', countryCode: 'IR',
        },
        idempotencyKey: `ci-refund-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: fakeProvider.name,
            providerReference: `ci-intent-refund-${suffix}`,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: `ci-refund-payment-${suffix}`,
          },
        },
      },
      include: { payments: true },
    });
    await webhookInventory.reserve(variantId, 1, refundOrder.id);
    const refundEvent = {
      eventId: `ci-event-refund-${suffix}`,
      paymentReference: `ci-intent-refund-${suffix}`,
      status: 'REFUNDED',
      amount: 12345,
      currency: 'USD',
    };
    await webhooks.handle(Buffer.from(JSON.stringify(refundEvent)), 'ci-valid-signature');
    const refundedOrder = await webhookPrisma.order.findUnique({ where: { id: refundOrder.id } });
    const refundedPayment = await webhookPrisma.payment.findUnique({ where: { id: refundOrder.payments[0].id } });
    assert.equal(refundedOrder.status, 'REFUNDED');
    assert.equal(refundedPayment.status, 'REFUNDED');
    const stockAfterRefund = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(stockAfterRefund.reserved, 0);

    const lateOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-LATE-${suffix}`,
        userId: successOrder.userId,
        email: customerEmail,
        status: 'CANCELLED',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        shippingAddressId: address.data.id,
        shippingAddressSnapshot: {
          recipient: 'CI Customer', line1: '1 Integration Test Street',
          city: 'Tehran', postalCode: '1234567890', countryCode: 'IR',
        },
        idempotencyKey: `ci-late-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: fakeProvider.name,
            providerReference: `ci-intent-late-${suffix}`,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: `ci-late-payment-${suffix}`,
          },
        },
      },
    });
    const lateEvent = {
      eventId: `ci-event-late-success-${suffix}`,
      paymentReference: `ci-intent-late-${suffix}`,
      status: 'SUCCEEDED',
      amount: 12345,
      currency: 'USD',
    };
    await webhooks.handle(Buffer.from(JSON.stringify(lateEvent)), 'ci-valid-signature');
    const reviewOrder = await webhookPrisma.order.findUnique({ where: { id: lateOrder.id } });
    assert.equal(reviewOrder.status, 'PAYMENT_REVIEW');
    const lateAudit = await webhookPrisma.auditLog.findFirst({
      where: { entity: 'Order', entityId: lateOrder.id, action: 'PAYMENT_LATE_SUCCESS_AFTER_CANCELLATION' },
    });
    assert.ok(lateAudit);

    await assert.rejects(
      webhooks.handle(Buffer.from(JSON.stringify({ ...successEvent, eventId: `ci-event-wrong-amount-${suffix}`, amount: 999 })), 'ci-valid-signature'),
      (error) => error.getStatus?.() === 409,
    );
    await assert.rejects(
      webhooks.handle(Buffer.from(JSON.stringify(successEvent)), 'bad-signature'),
    );
    const webhookCount = await webhookPrisma.paymentEvent.count();
    assert.ok(webhookCount >= 4);

    const OrderReservationExpiryService = (await import('../apps/api/dist/orders/order-reservation-expiry.service.js')).OrderReservationExpiryService;
    let cancelResult = 'CANCELLED';
    let getIntentStatus = 'PENDING';
    let cancelCalls = 0;
    const expiryProvider = {
      name: 'ci-expiry',
      verifyWebhook: async () => { throw new Error('Not used by expiry fixture'); },
      createIntent: async () => { throw new Error('Not used by expiry fixture'); },
      refund: async () => { throw new Error('Not used by expiry fixture'); },
      getIntent: async ({ paymentReference }) => ({
        id: paymentReference,
        status: getIntentStatus,
        amount: 12345,
        currency: 'USD',
      }),
      cancelIntent: async ({ paymentReference }) => {
        cancelCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return { id: paymentReference, status: cancelResult, amount: 12345, currency: 'USD' };
      },
    };
    const expiryWebhooks = new PaymentWebhookService(webhookPrisma, webhookInventory, expiryProvider);
    const expiryWorkerA = new OrderReservationExpiryService(webhookPrisma, expiryWebhooks, expiryProvider);
    const expiryWorkerB = new OrderReservationExpiryService(webhookPrisma, expiryWebhooks, expiryProvider);
    const expiryOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-EXPIRY-${suffix}`,
        userId: successOrder.userId,
        email: customerEmail,
        status: 'PAYMENT_PENDING',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        reservationExpiresAt: new Date(Date.now() - 60_000),
        reservationLeaseUntil: new Date(Date.now() - 60_000),
        idempotencyKey: `ci-expiry-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: expiryProvider.name,
            providerReference: `ci-expiry-intent-${suffix}`,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: `ci-expiry-payment-${suffix}`,
          },
        },
      },
    });
    await webhookInventory.reserve(variantId, 1, expiryOrder.id);
    const workerResults = await Promise.all([
      expiryWorkerA.processExpiredReservations(),
      expiryWorkerB.processExpiredReservations(),
    ]);
    assert.equal(cancelCalls, 1);
    assert.equal(workerResults.reduce((sum, result) => sum + result.processed, 0), 1);
    const expiredOrder = await webhookPrisma.order.findUnique({ where: { id: expiryOrder.id } });
    assert.equal(expiredOrder.status, 'CANCELLED');
    const stockAfterExpiry = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(stockAfterExpiry.reserved, 0);

    const pendingOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-PENDING-EXPIRY-${suffix}`,
        userId: successOrder.userId,
        email: customerEmail,
        status: 'PAYMENT_PENDING',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        reservationExpiresAt: new Date(Date.now() - 60_000),
        idempotencyKey: `ci-pending-expiry-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: expiryProvider.name,
            providerReference: `ci-pending-expiry-intent-${suffix}`,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: `ci-pending-expiry-payment-${suffix}`,
          },
        },
      },
    });
    await webhookInventory.reserve(variantId, 1, pendingOrder.id);
    cancelResult = 'PENDING';
    const unresolved = await expiryWorkerA.processExpiredReservations();
    assert.equal(unresolved.processed, 0);
    const stillPendingOrder = await webhookPrisma.order.findUnique({ where: { id: pendingOrder.id } });
    assert.equal(stillPendingOrder.status, 'PAYMENT_PENDING');
    const stockStillReserved = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(stockStillReserved.reserved, 1);

    cancelResult = 'CANCELLED';
    const resolved = await expiryWorkerB.processExpiredReservations();
    assert.equal(resolved.processed, 1);
    const finallyCancelled = await webhookPrisma.order.findUnique({ where: { id: pendingOrder.id } });
    assert.equal(finallyCancelled.status, 'CANCELLED');
    const finalStock = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(finalStock.reserved, 0);

    getIntentStatus = 'SUCCEEDED';
    const successfulReconcileOrder = await webhookPrisma.order.create({
      data: {
        number: `AE-CI-EXPIRY-PAID-${suffix}`,
        userId: successOrder.userId,
        email: customerEmail,
        status: 'PAYMENT_PENDING',
        currency: 'USD',
        subtotal: 12345,
        grandTotal: 12345,
        reservationExpiresAt: new Date(Date.now() - 60_000),
        idempotencyKey: `ci-expiry-paid-order-${suffix}`,
        items: { create: [{ variantId, sku: `CI-${suffix}`, title: 'CI Product', quantity: 1, unitPrice: 12345, total: 12345 }] },
        payments: {
          create: {
            provider: expiryProvider.name,
            providerReference: `ci-expiry-paid-intent-${suffix}`,
            status: 'INITIATED',
            amount: 12345,
            currency: 'USD',
            idempotencyKey: `ci-expiry-paid-payment-${suffix}`,
          },
        },
      },
    });
    await webhookInventory.reserve(variantId, 1, successfulReconcileOrder.id);
    const cancelCallsBeforeSuccess = cancelCalls;
    const successfulReconcile = await expiryWorkerA.processExpiredReservations();
    assert.equal(successfulReconcile.processed, 1);
    assert.equal(cancelCalls, cancelCallsBeforeSuccess);
    const paidAfterReconcile = await webhookPrisma.order.findUnique({ where: { id: successfulReconcileOrder.id } });
    assert.equal(paidAfterReconcile.status, 'PAID');
    const stockAfterReconcile = await webhookPrisma.inventory.findUnique({ where: { variantId } });
    assert.equal(stockAfterReconcile.quantity, 6);
    assert.equal(stockAfterReconcile.reserved, 0);
  } finally {
    await webhookPrisma.$disconnect();
  }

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
