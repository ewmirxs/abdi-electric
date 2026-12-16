# ABDI ELECTRIC

فروشگاه و زیرساخت تجارت الکترونیک تجهیزات برق، روشنایی، خانه هوشمند، سیستم‌های حفاظتی و تجهیزات صنعتی. بازار هدف اولیه ایران است و ساختار پروژه برای توسعهٔ بین‌المللی در آینده در نظر گرفته شده است.

زبان پیش‌فرض رابط فعلی فارسی و جهت نمایش RTL است. پشتیبانی کامل از زبان انگلیسی و مسیرهای چندزبانه هنوز تکمیل نشده است.

## وضعیت پروژه

این مخزن یک پایهٔ مهندسی در حال توسعه است؛ هنوز فروشگاه آمادهٔ دریافت سفارش واقعی یا استقرار عمومی نیست.

- کاتالوگ عمومی محصولات، صفحهٔ جزئیات محصول و فیلتر دسته‌بندی‌ها پیاده‌سازی شده‌اند.
- API احراز هویت مشتری، نشست‌های Refresh چرخشی و عملیات پایهٔ موجودی را دارد.
- صفحهٔ اصلی و صفحات کاتالوگ فارسی و راست‌چین هستند.
- حساب کاربری شامل ورود، ثبت‌نام، پروفایل، نشانی‌ها، علاقه‌مندی‌ها و تاریخچه و جزئیات فقط‌خواندنی سفارش است. سبد خرید هم برای مهمان و هم مشتری واردشده فعال است و پس از ورود/ثبت‌نام، سبد مهمان به‌صورت تراکنشی ادغام می‌شود.
- پنل مدیریت، مدیریت کاتالوگ و موجودی و صف و جزئیات سفارش را با دسترسی ADMIN ارائه می‌کند؛ بخش سفارش‌ها فعلاً فقط‌خواندنی است.
- Checkout فعلاً پیش‌نمایش اعتبارسنجی سبد و نشانی را انجام می‌دهد؛ نرخ ارسال فقط از Provider پیکربندی‌شده دریافت می‌شود. هنوز سفارش ایجاد نمی‌شود و موجودی رزرو نمی‌شود.
- هیچ محصول یا موجودی ساختگی در Seed ایجاد نمی‌شود.

جزئیات دقیق قابلیت‌های انجام‌شده و کارهای باقی‌مانده در [وضعیت تحویل فنی](docs/STATUS.md) ثبت شده است.

## فناوری‌ها

| بخش | فناوری |
|---|---|
| Storefront | Next.js 15، React 19، Tailwind CSS 4 |
| API | NestJS 11، TypeScript |
| Database | PostgreSQL 17، Prisma 7 با PostgreSQL driver adapter |
| Cache / Queue foundation | Redis 7 (در حال حاضر اتصال عملیاتی آن در جریان اصلی برنامه استفاده نمی‌شود) |
| Shared package | TypeScript contracts و محاسبات مشترک |
| CI | GitHub Actions، Node.js 22 |

ساختار مخزن از npm workspaces استفاده می‌کند.

## پیش‌نیازها

- Node.js نسخهٔ 22 یا بالاتر
- npm نسخهٔ 10 یا بالاتر
- Docker Engine و Docker Compose
- دسترسی به npm registry برای نصب وابستگی‌ها

## راه‌اندازی محلی

فرمان‌ها را از ریشهٔ مخزن اجرا کنید.

### ۱. دریافت کد و تنظیم محیط

```bash
git clone https://github.com/ewmirxs/abdi-electric.git
cd abdi-electric
cp .env.example .env
```

مقادیر فایل `.env.example` صرفاً برای توسعهٔ محلی هستند. برای محیط واقعی، رمزها و کلیدهای امن و منحصربه‌فرد تعریف کنید. مقدار `POSTGRES_PASSWORD` باید با رمز داخل `DATABASE_URL` هماهنگ باشد.

### ۲. اجرای سرویس‌های زیرساختی

```bash
docker compose -f compose.yaml up -d postgres
```

PostgreSQL روی پورت `5432` در دسترس قرار می‌گیرد. سرویس Redis در Compose توسعه موجود است، اما هنوز در مسیر اجرایی برنامه استفاده نمی‌شود. داده‌ها در volumeهای Docker نگهداری می‌شوند.

### ۳. نصب وابستگی‌ها

```bash
npm ci
```

### ۴. آماده‌سازی Prisma و پایگاه داده

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

Seed نقش‌های پایهٔ `CUSTOMER` و `ADMIN`، برند ABDI ELECTRIC و هفت دسته‌بندی اصلی را ایجاد می‌کند. محصول آزمایشی قدیمی به حالت `DRAFT` منتقل می‌شود تا سوابق احتمالی وابسته به آن حفظ شوند؛ محصول و موجودی آزمایشی جدیدی ساخته نمی‌شود.

### ۵. اجرای برنامه

```bash
npm run dev
```

نشانی‌های توسعه:

| سرویس | نشانی |
|---|---|
| فروشگاه | http://localhost:3000 |
| API | http://localhost:4000/api/v1 |
| Swagger / OpenAPI | http://localhost:4000/docs |
| Liveness | http://localhost:4000/api/v1/health/live |
| Readiness | http://localhost:4000/api/v1/health/ready |

مسیر Readiness اتصال PostgreSQL را بررسی می‌کند و در صورت آماده‌نبودن پایگاه داده پاسخ HTTP 503 می‌دهد.

## فرمان‌های اصلی

| فرمان | کاربرد |
|---|---|
| `npm run dev` | اجرای هم‌زمان وب و API در حالت توسعه |
| `npm test` | اجرای تست‌های مخزن و ساخت بستهٔ shared |
| `npm run build` | ساخت shared، تولید Prisma Client و Build API و وب |
| `npm run lint` | بررسی TypeScript وب و API |
| `npm run db:generate` | تولید Prisma Client |
| `npm run db:deploy` | اعمال migrationهای موجود |
| `npm run db:migrate` | اجرای Prisma Migrate در محیط توسعه |
| `npm run db:seed` | اجرای داده‌های پایهٔ اولیه |

برای ساخت نسخهٔ Production، ابتدا متغیرهای محیطی را متناسب با زیرساخت مقصد تنظیم و سپس `npm run build` را اجرا کنید.

## ساختار مخزن

```text
apps/
  api/          NestJS API، احراز هویت، کاتالوگ، موجودی و Prisma
  web/          Next.js storefront
packages/
  shared/       قراردادها و منطق مشترک TypeScript
docs/           معماری، API، امنیت، عملیات و وضعیت تحویل
infra/          تنظیمات زیرساخت و reverse proxy
compose.yaml    سرویس‌های محلی PostgreSQL و Redis
.github/
  workflows/    گردش‌کارهای CI
```

## API فعلی

Base URL: `/api/v1`

| متد | مسیر | دسترسی | توضیح |
|---|---|---|---|
| GET | `/health` | عمومی | بررسی پایهٔ سلامت API |
| GET | `/health/live` | عمومی | بررسی زنده‌بودن فرایند |
| GET | `/health/ready` | عمومی | بررسی آماده‌بودن PostgreSQL |
| GET | `/products` | عمومی | فهرست محصولات منتشرشده؛ پشتیبانی از `q`، `category`، `page` و `limit` |
| GET | `/products/:slug` | عمومی | جزئیات محصول منتشرشده |
| GET | `/cart/guest` | کوکی HttpOnly مهمان | دریافت یا ایجاد سبد مهمان با اعتبار ۳۰ روزه |
| POST | `/cart/guest/items` | کوکی HttpOnly مهمان | افزودن گونهٔ محصول به سبد مهمان |
| PATCH | `/cart/guest/items/:variantId` | کوکی HttpOnly مهمان | تغییر تعداد ردیف سبد مهمان |
| DELETE | `/cart/guest/items/:variantId` | کوکی HttpOnly مهمان | حذف ردیف سبد مهمان |
| DELETE | `/cart/guest` | کوکی HttpOnly مهمان | خالی‌کردن سبد مهمان |
| GET | `/cart` | Bearer token | دریافت یا ایجاد سبد خرید کاربر |
| POST | `/cart/items` | Bearer token | افزودن گونهٔ محصول به سبد؛ تعداد ۱ تا ۹۹ |
| PATCH | `/cart/items/:variantId` | Bearer token | تغییر تعداد یک ردیف سبد |
| DELETE | `/cart/items/:variantId` | Bearer token | حذف یک ردیف سبد |
| DELETE | `/cart` | Bearer token | خالی‌کردن سبد خرید |
| POST | `/checkout/preview` | Bearer token | اعتبارسنجی نشانی، قیمت، موجودی و وزن؛ بدون ایجاد سفارش یا رزرو |
| POST | `/checkout/shipping-rates` | Bearer token | درخواست نرخ از سرویس ارسال پیکربندی‌شده؛ Provider پیش‌فرض Fail-closed است |
| GET | `/orders` | Bearer token | فهرست سفارش‌های متعلق به مشتری |
| GET | `/orders/:number` | Bearer token | جزئیات سفارش متعلق به مشتری |
| GET | `/addresses` | Bearer token | فهرست نشانی‌های مشتری |
| POST | `/addresses` | Bearer token | ثبت نشانی |
| PATCH | `/addresses/:id` | Bearer token | ویرایش نشانی یا تغییر نشانی پیش‌فرض؛ نشانی متصل به سفارش محافظت می‌شود |
| DELETE | `/addresses/:id` | Bearer token | حذف نشانی استفاده‌نشده |
| GET | `/wishlist` | Bearer token | فهرست علاقه‌مندی‌های مشتری |
| POST | `/wishlist/:productId` | Bearer token | افزودن محصول منتشرشده به علاقه‌مندی‌ها |
| DELETE | `/wishlist/:productId` | Bearer token | حذف محصول از علاقه‌مندی‌ها |
| GET | `/admin/orders` | Bearer token + ADMIN | صف سفارش‌ها با فیلتر وضعیت و خلاصهٔ امن |
| GET | `/admin/orders/:number` | Bearer token + ADMIN | جزئیات سفارش و نشانی تحویل بدون اطلاعات حساس پرداخت |
| GET | `/admin/products` | Bearer token + ADMIN | فهرست محصولات و موجودی |
| POST | `/admin/products` | Bearer token + ADMIN | ایجاد محصول پیش‌نویس |
| PATCH | `/admin/products/:productId` | Bearer token + ADMIN | ویرایش مشخصات محصول |
| POST | `/admin/products/:productId/publish` | Bearer token + ADMIN | انتشار محصول |
| POST | `/admin/products/:productId/draft` | Bearer token + ADMIN | بازگرداندن محصول به پیش‌نویس |
| PATCH | `/admin/products/:productId/variants/:variantId/inventory` | Bearer token + ADMIN | اصلاح موجودی همراه با ثبت گردش موجودی و Audit Log |
| POST | `/auth/register` | عمومی، محدودشده | ثبت‌نام مشتری |
| POST | `/auth/login` | عمومی، محدودشده | ورود مشتری |
| POST | `/auth/refresh` | Refresh cookie، محدودشده | چرخش نشست و دریافت Access Token |
| POST | `/auth/logout` | Refresh cookie، محدودشده | لغو نشست جاری |
| GET | `/auth/me` | Bearer token | دریافت پروفایل کاربر جاری |

پاسخ عمومی کاتالوگ فقط موجودی قابل‌دسترس محاسبه‌شده را نشان می‌دهد و مقدار خام موجودی، مقدار رزروشده و آستانهٔ هشدار داخلی را افشا نمی‌کند. سبد مهمان با کوکی HttpOnly و ذخیرهٔ هش توکن نگهداری می‌شود؛ پس از ورود یا ثبت‌نام، اقلام آن به‌صورت تراکنشی با سبد مشتری ادغام می‌شوند. قیمت و موجودی قابل‌دسترس هنگام خواندن سبد محاسبه می‌شوند و افزودن به سبد به معنی رزرو موجودی نیست. Checkout فعلی فقط پیش‌نمایش اعتبارسنجی است و سفارش یا رزرو ایجاد نمی‌کند. عملیات رزرو، آزادسازی و نهایی‌سازی موجودی در لایهٔ داخلی سرویس، تراکنشی و دارای کلیدهای idempotency هستند.

فهرست به‌روز مسیرها و محدودیت‌ها در [مستند API](docs/API.md) آمده است.

## متغیرهای محیطی مهم

| متغیر | کاربرد |
|---|---|
| `NODE_ENV` | محیط اجرا |
| `PORT` / `API_PORT` | پورت وب و API |
| `NEXT_PUBLIC_API_URL` | نشانی API از سمت مرورگر |
| `API_INTERNAL_URL` | نشانی داخلی API برای رندر سمت سرور |
| `NEXT_PUBLIC_SITE_URL` | نشانی عمومی وب‌سایت |
| `DATABASE_URL` | اتصال PostgreSQL |
| `DATABASE_POOL_MAX` | سقف اتصال‌های PostgreSQL در هر پردازهٔ API |
| `JWT_ACCESS_SECRET` | کلید امضای Access Token؛ حداقل ۳۲ بایت تصادفی |
| `CORS_ORIGINS` | فهرست Originهای مجاز، جداشده با کاما |
| `TRUST_PROXY_HOPS` | تعداد پراکسی‌های معتمد جلوی API؛ در Compose تولیدی برای Nginx برابر ۱ است |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | اعتبارنامهٔ Seed یک‌بارهٔ مدیر؛ فقط در فایل محیطی خصوصی Production |

فهرست کامل و مقادیر نمونه در [.env.example](.env.example) قرار دارد. فایل واقعی `.env` و رمزهای تولیدی را هرگز Commit نکنید.

## امنیت و ملاحظات استقرار

- رمز عبور با Argon2id هش می‌شود.
- نشست Refresh به‌صورت مقدار هش‌شده در پایگاه داده نگهداری و هنگام تمدید چرخانده می‌شود.
- کوکی Refresh در محیط Production باید از HTTPS و ویژگی Secure استفاده کند.
- API از اعتبارسنجی DTO، Helmet، CORS محدودشده و محدودسازی نرخ درخواست استفاده می‌کند.
- پرداخت پیش‌فرض تا زمان پیکربندی ارائه‌دهندهٔ واقعی، Fail-closed است و پرداختی ایجاد نمی‌کند.
- Compose محلی و تنظیمات Production نقطهٔ شروع زیرساخت هستند، نه استقرار آمادهٔ انتشار عمومی.

پیش از انتشار عمومی باید Secretهای واقعی، DNS، TLS، پشتیبان‌گیری رمزگذاری‌شده، مانیتورینگ، ثبت رخداد، سیاست بازیابی، محدودیت دسترسی شبکه و اعتبارنامه‌های سرویس‌دهندگان بیرونی تنظیم و آزمایش شوند. جزئیات بیشتر در [مستند امنیت](docs/SECURITY.md) و [راهنمای عملیات](docs/OPERATIONS.md) آمده است.

## CI و بررسی کیفیت

GitHub Actions برای Pull Requestهای مقصد `main` و Push به `main` این مراحل را اجرا می‌کند:

1. نصب تکرارپذیر وابستگی‌ها با Node.js 22 از طریق `npm ci` و اجرای `npm audit --audit-level=moderate`
2. تولید Prisma Client، اعمال migrationها و اجرای Seed پایه
3. اجرای تست‌های مخزن با `npm test` و بررسی TypeScript با `npm run lint`
4. Build بستهٔ shared، API و storefront با `npm run build`
5. اعتبارسنجی Compose تولیدی و ساخت Docker imageهای API و Storefront؛ سپس اجرای API روی PostgreSQL آزمایشی و تست یکپارچهٔ واقعی احراز هویت، ثبت‌نام هم‌زمان، سبد مهمان و ادغام آن، کاتالوگ، انتخاب هم‌زمان نشانی پیش‌فرض، Checkout، علاقه‌مندی‌ها، RBAC، چرخش Refresh و رزرو هم‌زمان موجودی

وضعیت اجرای آخر را در بخش Actions مخزن ببینید. نصب وابستگی‌ها در CI و Docker با `npm ci` و بر اساس `package-lock.json` انجام می‌شود. CI علاوه بر تست‌های یکپارچهٔ PostgreSQL و ساخت Docker، هفت تست مرورگر Chromium را با Playwright اجرا می‌کند. برای اجرای محلی پس از آماده‌بودن API و دیتابیس روی پورت ۴۰۰۰، ابتدا `npx playwright install chromium` و سپس `npm run test:e2e` را اجرا کنید. این تست‌های اولیه جایگزین پوشش کامل خرید، پرداخت، پنل مدیریت، SAST/DAST، آزمون بار یا تست پذیرش روی Staging نیستند.

## نقشهٔ راه کوتاه

- تکمیل چرخهٔ سفارش، رزرو موجودی با انقضا و آزادسازی خودکار و snapshot نشانی تحویل
- تکمیل Checkout و ایجاد سفارش پس از آماده‌شدن سرویس‌های پرداخت و ارسال
- اتصال واقعی درگاه پرداخت، اعتبارسنجی امضای Webhook و بازپرداخت
- نرخ‌گیری و اتصال سرویس ارسال
- تکمیل گردش‌کار عملیاتی مدیریت سفارش‌ها با کنترل دسترسی و Audit Log
- تکمیل حساب کاربری، نشانی‌ها، بازیابی رمز و تأیید ایمیل
- تکمیل ترجمه و مسیرهای انگلیسی
- تکمیل پوشش E2E برای سبد مهمان، Checkout واقعی، پرداخت و پنل مدیریت و آماده‌سازی استقرار Production

---

**ABDI ELECTRIC** — زیرساخت فروش آنلاین تجهیزات برق و هوشمندسازی.
