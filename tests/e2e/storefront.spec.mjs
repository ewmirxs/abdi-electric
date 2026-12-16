import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

test('homepage renders Persian RTL branding and primary navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/عبدی الکتریک/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('navigation', { name: 'ناوبری اصلی' })).toBeVisible();
  await expect(page.locator('header').getByRole('link', { name: 'سبد خرید' })).toHaveAttribute('href', '/cart');
});

test('product catalog page renders its heading and category navigation', async ({ page }) => {
  await page.goto('/products');
  await expect(page.getByRole('heading', { level: 1, name: 'محصولات و تجهیزات' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'فیلتر دسته‌بندی محصولات' }).getByRole('link', { name: 'همه محصولات' })).toBeVisible();
});

test('account page exposes the login and registration entry point', async ({ page }) => {
  await page.goto('/account');
  await expect(page.getByRole('heading', { level: 1, name: 'ورود و ثبت‌نام' })).toBeVisible();
});

test('cart page renders in RTL without requiring a signed-in customer', async ({ page }) => {
  await page.goto('/cart');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'سبد خرید شما' })).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('dir', 'rtl');
});

test('mobile storefront keeps the brand and cart navigation accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'ABDI ELECTRIC - صفحه اصلی' })).toBeVisible();
  await expect(page.locator('header').getByRole('link', { name: 'سبد خرید' })).toBeVisible();
});


test('customer can register, see the authenticated account and sign out', async ({ page }, testInfo) => {
  const email = `playwright-${Date.now()}-${testInfo.workerIndex}@example.test`;
  await page.goto('/account');
  await page.getByRole('button', { name: 'ثبت‌نام', exact: true }).click();
  await page.getByLabel('نام', { exact: true }).fill('Playwright');
  await page.getByLabel('نام خانوادگی', { exact: true }).fill('Customer');
  await page.getByLabel('ایمیل', { exact: true }).fill(email);
  await page.getByLabel('رمز عبور', { exact: true }).fill('E2e!SecurePass2026');
  await page.getByLabel('تکرار رمز عبور', { exact: true }).fill('E2e!SecurePass2026');
  await page.getByRole('button', { name: 'ساخت حساب', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'حساب کاربری' })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'خروج', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('از حساب خود خارج شدید.');
});

test('checkout prompts a guest to authenticate before continuing', async ({ page }) => {
  await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'برای ادامه تسویه وارد حساب شوید' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ورود یا ثبت‌نام' })).toHaveAttribute('href', '/account');
});


test('guest cart is merged into the customer account after registration', async ({ page }, testInfo) => {
  const suffix = `${Date.now()}-${testInfo.workerIndex}`;
  const slug = `pw-guest-cart-${suffix}`;
  const productName = `Playwright Guest Cart ${suffix}`;
  const email = `playwright-cart-${suffix}@example.test`;
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  let productId;
  let variantId;

  try {
    const product = await prisma.product.create({
      data: {
        name: productName,
        slug,
        description: 'Temporary published product for browser guest-cart merge coverage.',
        status: 'PUBLISHED',
        variants: {
          create: {
            sku: `PW-GUEST-CART-${suffix}`,
            title: 'Standard',
            attributes: {},
            price: 25000,
            currency: 'IRT',
            weightGrams: 200,
            inventory: { create: { quantity: 10, reserved: 0 } },
          },
        },
      },
      select: { id: true, slug: true, variants: { select: { id: true } } },
    });
    productId = product.id;
    variantId = product.variants[0].id;

    await page.goto(`/products/${product.slug}`);
    await page.getByRole('button', { name: 'افزودن به سبد خرید' }).click();
    const addStatus = page.getByRole('status');
    const addError = page.getByRole('alert');
    await expect(page.locator('[role="status"], [role="alert"]').first()).toBeVisible();
    if (await addError.isVisible()) {
      throw new Error(`Guest cart add failed: ${await addError.innerText()}`);
    }
    await expect(addStatus).toContainText('به سبد اضافه شد');

    await page.goto('/account');
    await page.getByRole('button', { name: 'ثبت‌نام', exact: true }).click();
    await page.getByLabel('نام', { exact: true }).fill('Playwright');
    await page.getByLabel('نام خانوادگی', { exact: true }).fill('Cart Customer');
    await page.getByLabel('ایمیل', { exact: true }).fill(email);
    await page.getByLabel('رمز عبور', { exact: true }).fill('E2e!SecurePass2026');
    await page.getByLabel('تکرار رمز عبور', { exact: true }).fill('E2e!SecurePass2026');
    await page.getByRole('button', { name: 'ساخت حساب', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'حساب کاربری' })).toBeVisible();

    await page.goto('/cart');
    const cartItem = page.getByRole('link', { name: productName, exact: true });
    await expect(cartItem).toBeVisible();
    await expect(page.getByText('1 قلم در سبد', { exact: true })).toBeVisible();
  } finally {
    if (variantId) {
      await prisma.cartItem.deleteMany({ where: { variantId } });
      await prisma.guestCartItem.deleteMany({ where: { variantId } });
    }
    if (productId) await prisma.product.deleteMany({ where: { id: productId } });
    await prisma.$disconnect();
  }
});
