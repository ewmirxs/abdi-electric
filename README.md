# ABDI ELECTRIC

فروشگاه و زیرساخت تجارت الکترونیک تجهیزات برق، روشنایی، خانه هوشمند، سیستم‌های حفاظتی و تجهیزات صنعتی. بازار هدف اولیه ایران است و ساختار پروژه برای توسعهٔ بین‌المللی در آینده در نظر گرفته شده است.

زبان پیش‌فرض رابط فعلی فارسی و جهت نمایش RTL است. پشتیبانی کامل از زبان انگلیسی و مسیرهای چندزبانه هنوز تکمیل نشده است.

## وضعیت پروژه

این مخزن یک پایهٔ مهندسی در حال توسعه است؛ هنوز فروشگاه آمادهٔ دریافت سفارش واقعی یا استقرار عمومی نیست.

- کاتالوگ عمومی محصولات، صفحهٔ جزئیات محصول و فیلتر دسته‌بندی‌ها پیاده‌سازی شده‌اند.
- API احراز هویت مشتری، نشست‌های Refresh چرخشی و عملیات پایهٔ موجودی را دارد.
- صفحهٔ اصلی و صفحات کاتالوگ فارسی و راست‌چین هستند.
- سبد خرید، ثبت سفارش، پرداخت واقعی و پنل مدیریت هنوز پیاده‌سازی نشده‌اند.
- هیچ محصول یا موجودی ساختگی در Seed ایجاد نمی‌شود.

جزئیات دقیق قابلیت‌های انجام‌شده و کارهای باقی‌مانده در [وضعیت تحویل فنی](docs/STATUS.md) ثبت شده است.

## فناوری‌ها

| بخش | فناوری |
|---|---|
| Storefront | Next.js 15، React 19، Tailwind CSS 4 |
| API | NestJS 11، TypeScript |
| Database | PostgreSQL، Prisma 6 |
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
docker compose -f compose.yaml up -d postgres redis
```

PostgreSQL روی پورت `5432` و Redis روی پورت `6379` در دسترس قرار می‌گیرند. داده‌ها در volumeهای Docker نگهداری می‌شوند.

### ۳. نصب وابستگی‌ها

```bash
npm install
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
| POST | `/auth/register` | عمومی، محدودشده | ثبت‌نام مشتری |
| POST | `/auth/login` | عمومی، محدودشده | ورود مشتری |
| POST | `/auth/refresh` | Refresh cookie، محدودشده | چرخش نشست و دریافت Access Token |
| POST | `/auth/logout` | Refresh cookie، محدودشده | لغو نشست جاری |
| GET | `/auth/me` | Bearer token | دریافت پروفایل کاربر جاری |

پاسخ عمومی کاتالوگ فقط موجودی قابل‌دسترس محاسبه‌شده را نشان می‌دهد و مقدار خام موجودی، مقدار رزروشده و آستانهٔ هشدار داخلی را افشا نمی‌کند. عملیات رزرو، آزادسازی و نهایی‌سازی موجودی در لایهٔ داخلی سرویس قرار دارند و هنوز API عمومی Checkout نیستند.

فهرست به‌روز مسیرها و محدودیت‌ها در [مستند API](docs/API.md) آمده است.

## متغیرهای محیطی مهم

| متغیر | کاربرد |
|---|---|
| `NODE_ENV` | محیط اجرا |
| `WEB_PORT` / `API_PORT` | پورت وب و API |
| `NEXT_PUBLIC_API_URL` | نشانی API از سمت مرورگر |
| `API_INTERNAL_URL` | نشانی داخلی API برای رندر سمت سرور |
| `NEXT_PUBLIC_SITE_URL` | نشانی عمومی وب‌سایت |
| `DATABASE_URL` | اتصال PostgreSQL |
| `REDIS_URL` | نشانی Redis |
| `JWT_ACCESS_SECRET` | کلید امضای Access Token؛ حداقل ۳۲ بایت تصادفی |
| `CORS_ORIGINS` | فهرست Originهای مجاز، جداشده با کاما |
| `STORE_NAME` | نام فروشگاه |
| `STORE_DEFAULT_LOCALE` | زبان پیش‌فرض؛ مقدار فعلی `fa` |
| `STORE_DEFAULT_CURRENCY` | واحد پول پیش‌فرض؛ مقدار فعلی `IRT` |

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

1. نصب وابستگی‌ها با Node.js 22
2. اجرای `npm test`
3. تولید Prisma Client و Build بستهٔ shared، API و storefront با `npm run build`

وضعیت اجرای آخر را در بخش Actions مخزن ببینید. موفقیت CI جایگزین تست یکپارچه با PostgreSQL، آزمون مرورگر، بررسی امنیتی یا تست پذیرش پیش از انتشار نیست.

## نقشهٔ راه کوتاه

- سبد خرید معتبر و پایدار برای کاربر
- Checkout، ایجاد سفارش و تاریخچه/رهگیری سفارش
- اتصال واقعی درگاه پرداخت، اعتبارسنجی امضای Webhook و بازپرداخت
- نرخ‌گیری و اتصال سرویس ارسال
- API و داشبورد مدیریت با کنترل دسترسی و Audit Log
- تکمیل حساب کاربری، نشانی‌ها، بازیابی رمز و تأیید ایمیل
- تکمیل ترجمه و مسیرهای انگلیسی
- تست‌های Integration و E2E و آماده‌سازی استقرار Production

---

**ABDI ELECTRIC** — زیرساخت فروش آنلاین تجهیزات برق و هوشمندسازی.
