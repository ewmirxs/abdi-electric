import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Cable,
  Camera,
  Cpu,
  Factory,
  Home as HomeIcon,
  Lightbulb,
  PackageCheck,
  Plug,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  Wrench,
} from 'lucide-react';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';

export const dynamic = 'force-dynamic';

type Product = {
  id: string;
  name: string;
  slug: string;
  images: { url: string; alt: string }[];
  variants: { price: number; currency: string }[];
  brand?: { name: string } | null;
};

async function getProducts(): Promise<Product[]> {
  try {
    const response = await fetch(
      `${process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api/v1'}/products?limit=4`,
      { next: { revalidate: 60 } },
    );

    if (!response.ok) return [];

    const data = await response.json();
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

const categories = [
  {
    name: 'سیم و کابل',
    englishName: 'Wires & Cables',
    slug: 'wires-cables',
    note: 'سیم مفتولی، کابل افشان، کابل قدرت و کنترل',
    icon: Cable,
  },
  {
    name: 'کلید و پریز',
    englishName: 'Switches & Sockets',
    slug: 'switches-sockets',
    note: 'کلیدهای برق، پریزهای معمولی و ارت‌دار',
    icon: ToggleLeft,
  },
  {
    name: 'روشنایی و LED',
    englishName: 'Lighting & LED',
    slug: 'lighting',
    note: 'لامپ، پروژکتور، نوار LED و چراغ خطی',
    icon: Lightbulb,
  },
  {
    name: 'خانه هوشمند',
    englishName: 'Smart Home',
    slug: 'smart-home-automation',
    note: 'کلید هوشمند، سنسور و کنترل روشنایی',
    icon: HomeIcon,
  },
  {
    name: 'دوربین مداربسته',
    englishName: 'CCTV & Security',
    slug: 'cctv-security',
    note: 'دوربین، دستگاه ضبط و تجهیزات حفاظتی',
    icon: Camera,
  },
  {
    name: 'تجهیزات صنعتی',
    englishName: 'Industrial Equipment',
    slug: 'industrial-equipment',
    note: 'کنتاکتور، رله، تابلو برق و اتوماسیون',
    icon: Factory,
  },
  {
    name: 'تجهیزات برق عمومی',
    englishName: 'Electrical Supplies',
    slug: 'electrical-supplies',
    note: 'جعبه، لوله، اتصالات و ابزار نصب',
    icon: Wrench,
  },
];

const promoHighlights = [
  {
    title: 'تجهیزات موردنیاز پروژه',
    note: 'دسترسی به گروه‌های مختلف تجهیزات برق، روشنایی و کنترل در یک کاتالوگ.',
    icon: Boxes,
  },
  {
    title: 'بررسی مشخصات فنی',
    note: 'امکان بررسی اطلاعات و مشخصات ثبت‌شده برای هر محصول در صفحه جزئیات.',
    icon: Cpu,
  },
  {
    title: 'سبد کالای تخصصی',
    note: 'تمرکز بر نیازهای برق ساختمان، اتوماسیون و کاربردهای صنعتی.',
    icon: Sparkles,
  },
];

const advantages = [
  {
    icon: BadgeCheck,
    title: 'تمرکز تخصصی',
    copy: 'تمرکز فروشگاه بر تجهیزات برق، روشنایی، امنیت و خانه هوشمند است.',
  },
  {
    icon: ShieldCheck,
    title: 'اطلاعات محصول',
    copy: 'مشخصات و تصاویر ثبت‌شده برای هر کالا در صفحه جزئیات آن قابل بررسی است.',
  },
  {
    icon: Boxes,
    title: 'دسته‌بندی موضوعی',
    copy: 'گروه‌بندی محصولات برای پیدا کردن ساده‌تر تجهیزات موردنیاز.',
  },
  {
    icon: PackageCheck,
    title: 'مناسب نیازهای متنوع',
    copy: 'از ملزومات برق ساختمان تا تجهیزات اتوماسیون و مصارف صنعتی.',
  },
];

const smartHomeFeatures = [
  {
    title: 'کنترل روشنایی',
    note: 'کلیدها و ماژول‌های هوشمند برای مدیریت روشنایی.',
    icon: Lightbulb,
  },
  {
    title: 'سنسور و امنیت',
    note: 'تجهیزات پایش محیط، سنسورهای حرکتی و سامانه‌های حفاظتی.',
    icon: Camera,
  },
  {
    title: 'اتوماسیون ساختمان',
    note: 'تجهیزات کنترلی و ماژول‌های مورد استفاده در ساختمان هوشمند.',
    icon: Factory,
  },
];

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('fa-IR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount / 100);
  } catch {
    return `${new Intl.NumberFormat('fa-IR').format(amount / 100)} ${currency}`;
  }
}

export default async function Home() {
  const products = await getProducts();

  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl">
        {/* Hero */}
        <section className="bg-[#0b1b2b] text-white">
          <div className="shell grid gap-12 py-20 md:grid-cols-2 md:items-center md:py-28">
            <div>
              <div className="eyebrow mb-6 !text-[#7fb3ff]">ABDI ELECTRIC</div>
              <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight md:text-6xl">
                تجهیزات برق و خانه هوشمند،
                <br />
                <span className="text-[#3d8bff]">برای پروژه‌های واقعی.</span>
              </h1>
              <p className="mt-7 max-w-lg text-sm leading-8 text-white/70 md:text-base">
                از سیم و کابل و کلید و پریز تا روشنایی، دوربین مداربسته و تجهیزات
                صنعتی؛ کاتالوگی تخصصی برای بررسی و انتخاب تجهیزات الکتریکی.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-3 bg-[#1d6fe0] px-7 py-4 text-xs font-medium tracking-wide text-white transition-colors hover:bg-[#175bbd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  مشاهده فروشگاه
                  <ArrowLeftIcon />
                </Link>
                <Link
                  href="/products"
                  className="inline-flex items-center gap-3 border border-white/30 px-7 py-4 text-xs font-medium tracking-wide text-white transition-colors hover:border-white/70 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  دسته‌بندی محصولات
                  <ArrowUpRight size={15} />
                </Link>
              </div>
              <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
                <div>
                  <dt className="text-[11px] text-white/50">حوزه فعالیت</dt>
                  <dd className="mt-2 text-sm text-white/90">برق و اتوماسیون</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-white/50">بازار هدف</dt>
                  <dd className="mt-2 text-sm text-white/90">ایران و بین‌الملل</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-white/50">گروه محصولات</dt>
                  <dd className="mt-2 text-sm text-white/90">۷ دسته تخصصی</dd>
                </div>
              </dl>
            </div>

            <div className="relative">
              <div className="relative aspect-[4/3] overflow-hidden border border-white/10 bg-[#132a41]">
                <Image
                  src="https://images.unsplash.com/photo-1558449028-b53a39d100fc?w=1200"
                  alt="تجهیزات الکتریکی و تابلو برق صنعتی"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
              <div className="absolute -bottom-5 -right-3 hidden bg-white p-5 shadow-xl md:block">
                <div className="flex items-center gap-3">
                  <Plug size={18} className="text-[#1d6fe0]" strokeWidth={1.6} />
                  <div>
                    <div className="text-xs font-medium text-[#0b1b2b]">
                      کاتالوگ تخصصی
                    </div>
                    <div className="mt-1 text-[11px] text-[#5b6878]">
                      تجهیزات برق و هوشمندسازی
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="shell py-20 md:py-28" id="categories">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow mb-4">دسته‌بندی محصولات</div>
              <h2 className="text-3xl font-semibold tracking-tight text-[#0b1b2b] md:text-4xl">
                هر چیزی که یک پروژه برقی نیاز دارد.
              </h2>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#1d6fe0] hover:text-[#175bbd]"
            >
              مشاهده همه محصولات
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categories.map(({ name, englishName, slug, note, icon: Icon }) => (
              <Link
                key={name}
                href={`/products?category=${slug}`}
                className="group flex flex-col justify-between border border-[#e2e8f0] bg-white p-6 transition-all hover:-translate-y-1 hover:border-[#1d6fe0]/40 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d6fe0]"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center bg-[#eef4ff] text-[#1d6fe0]">
                    <Icon size={20} strokeWidth={1.6} />
                  </span>
                  <ArrowUpRight
                    size={15}
                    className="text-[#b6c2d2] transition-colors group-hover:text-[#1d6fe0]"
                  />
                </div>
                <div className="mt-6">
                  <h3 className="text-base font-semibold text-[#0b1b2b]">{name}</h3>
                  <div
                    dir="ltr"
                    className="mt-1 text-[11px] uppercase tracking-wider text-[#8a97a8]"
                  >
                    {englishName}
                  </div>
                  <p className="mt-3 text-xs leading-6 text-[#5b6878]">{note}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured products from the live API */}
        <section className="bg-[#f5f7fa] py-20 md:py-28" id="featured">
          <div className="shell">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="eyebrow mb-4">محصولات منتخب</div>
                <h2 className="text-3xl font-semibold tracking-tight text-[#0b1b2b] md:text-4xl">
                  محصولات ABDI ELECTRIC
                </h2>
              </div>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#1d6fe0] hover:text-[#175bbd]"
              >
                همه محصولات
                <ArrowLeftIcon />
              </Link>
            </div>

            {products.length > 0 ? (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {products.map((product) => {
                  const variant = product.variants[0];

                  return (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      className="group flex flex-col border border-[#e2e8f0] bg-white transition-all hover:-translate-y-1 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d6fe0]"
                    >
                      <div className="relative aspect-square overflow-hidden bg-[#eef1f5]">
                        <Image
                          src={
                            product.images[0]?.url ??
                            'https://images.unsplash.com/photo-1558449028-b53a39d100fc?w=900'
                          }
                          alt={product.images[0]?.alt ?? product.name}
                          fill
                          unoptimized
                          sizes="(max-width: 700px) 50vw, 25vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <span className="absolute right-3 top-3 bg-[#0b1b2b] px-3 py-1.5 text-[10px] font-medium text-white">
                          منتخب
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="text-sm font-medium leading-6 text-[#0b1b2b]">
                          {product.name}
                        </h3>
                        <div className="mt-1 text-[11px] text-[#8a97a8]">
                          {product.brand?.name ?? 'ABDI ELECTRIC'}
                        </div>
                        <div className="mt-auto pt-4 text-sm font-semibold text-[#0b1b2b]">
                          {variant
                            ? money(variant.price, variant.currency)
                            : 'مشاهده جزئیات'}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="border border-[#dbe3ec] bg-white p-8 text-sm leading-7 text-[#5b6878]">
                در حال حاضر محصولی برای نمایش وجود ندارد. پس از انتشار محصولات در
                کاتالوگ، محصولات این بخش نمایش داده می‌شوند.
              </div>
            )}
          </div>
        </section>

        {/* Promotional section */}
        <section className="bg-[#0b1b2b] py-20 text-white md:py-24" id="promo">
          <div className="shell grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <div>
              <div className="eyebrow mb-5 !text-[#7fb3ff]">تجهیزات پروژه‌ای</div>
              <h2 className="text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
                از ملزومات برق ساختمان تا تجهیزات صنعتی.
              </h2>
              <p className="mt-6 max-w-xl text-sm leading-8 text-white/70">
                گروه‌های متنوع تجهیزات برق، روشنایی، امنیت و اتوماسیون را در کاتالوگ
                ABDI ELECTRIC بررسی کنید و مشخصات محصولات را در صفحه جزئیات ببینید.
              </p>
              <div className="mt-9">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-3 bg-[#1d6fe0] px-7 py-4 text-xs font-medium text-white transition-colors hover:bg-[#175bbd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  ورود به کاتالوگ
                  <ArrowLeftIcon />
                </Link>
              </div>
            </div>

            <div className="grid gap-4">
              {promoHighlights.map(({ title, note, icon: Icon }) => (
                <div
                  key={title}
                  className="flex gap-4 border border-white/10 bg-white/[0.03] p-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#1d6fe0]/15 text-[#7fb3ff]">
                    <Icon size={18} strokeWidth={1.6} />
                  </span>
                  <div>
                    <div className="text-sm font-medium">{title}</div>
                    <p className="mt-2 text-xs leading-6 text-white/65">{note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Smart-home showcase */}
        <section className="shell py-20 md:py-28" id="smart-home">
          <div className="grid gap-14 lg:grid-cols-2 lg:items-center">
            <div className="relative aspect-[4/3] overflow-hidden border border-[#e2e8f0] bg-[#eef1f5]">
              <Image
                src="https://images.unsplash.com/photo-1558002038-1055907df827?w=1200"
                alt="نمایی از تجهیزات کنترل و هوشمندسازی ساختمان"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <div>
              <div className="eyebrow mb-5">خانه هوشمند و اتوماسیون</div>
              <h2 className="text-3xl font-semibold leading-tight tracking-tight text-[#0b1b2b] md:text-4xl">
                ساختمان هوشمند، از زیرساخت برق شروع می‌شود.
              </h2>
              <p className="mt-6 max-w-xl text-sm leading-8 text-[#5b6878]">
                کنترل روشنایی، سنسورها و ماژول‌های اتوماسیون در کنار تجهیزات برق
                پایه قرار می‌گیرند. این بخش به معرفی گروه محصولات هوشمندسازی
                ساختمان اختصاص دارد.
              </p>
              <div className="mt-9 grid gap-4 sm:grid-cols-3">
                {smartHomeFeatures.map(({ title, note, icon: Icon }) => (
                  <div key={title} className="border border-[#e2e8f0] bg-white p-5">
                    <Icon size={18} className="text-[#1d6fe0]" strokeWidth={1.6} />
                    <div className="mt-4 text-sm font-medium text-[#0b1b2b]">
                      {title}
                    </div>
                    <p className="mt-2 text-xs leading-6 text-[#5b6878]">{note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Trust and advantages */}
        <section className="border-y border-[#e6ebf1] bg-[#f5f7fa] py-16">
          <div className="shell">
            <div className="mb-10 text-center">
              <div className="eyebrow mb-4">چرا ABDI ELECTRIC</div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#0b1b2b] md:text-3xl">
                تمرکز تخصصی برای انتخاب آگاهانه‌تر.
              </h2>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {advantages.map(({ icon: Icon, title, copy }) => (
                <div key={title} className="bg-white p-6">
                  <span className="flex h-11 w-11 items-center justify-center bg-[#eef4ff] text-[#1d6fe0]">
                    <Icon size={20} strokeWidth={1.6} />
                  </span>
                  <h3 className="mt-5 text-sm font-semibold text-[#0b1b2b]">
                    {title}
                  </h3>
                  <p className="mt-2 text-xs leading-6 text-[#5b6878]">{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-[#0b1b2b] py-20 text-white md:py-24">
          <div className="shell flex flex-col items-center text-center">
            <div className="eyebrow mb-5 !text-[#7fb3ff]">انتخاب تجهیزات موردنیاز</div>
            <h2 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
              کاتالوگ تجهیزات برق و خانه هوشمند ABDI ELECTRIC
            </h2>
            <p className="mt-6 max-w-xl text-sm leading-8 text-white/70">
              برای مشاهده محصولات و بررسی مشخصات تجهیزات موردنیاز، وارد کاتالوگ
              فروشگاه شوید.
            </p>
            <Link
              href="/products"
              className="mt-9 inline-flex items-center gap-3 bg-[#1d6fe0] px-8 py-4 text-xs font-medium text-white transition-colors hover:bg-[#175bbd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              مشاهده محصولات
              <ArrowLeftIcon />
            </Link>
          </div>
        </section>
      </main>
      <StoreFooter />
    </>
  );
}

function ArrowLeftIcon() {
  return <ArrowRight size={15} className="rotate-180" aria-hidden="true" />;
}
