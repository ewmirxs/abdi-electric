import { test, expect } from '@playwright/test';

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
