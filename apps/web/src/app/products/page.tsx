import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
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

const categories = [
  { name: 'همه محصولات', slug: '' },
  { name: 'سیم و کابل', slug: 'wires-cables' },
  { name: 'کلید و پریز', slug: 'switches-sockets' },
  { name: 'روشنایی', slug: 'lighting' },
  { name: 'خانه هوشمند', slug: 'smart-home-automation' },
  { name: 'دوربین و امنیت', slug: 'cctv-security' },
  { name: 'تجهیزات صنعتی', slug: 'industrial-equipment' },
  { name: 'تجهیزات برق عمومی', slug: 'electrical-supplies' },
];

async function getProducts(category?: string): Promise<Product[]> {
  try {
    const query = new URLSearchParams({ limit: '48' });
    if (category) query.set('category', category);
    const response = await fetch(
      `${process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api/v1'}/products?${query.toString()}`,
      { next: { revalidate: 30 } },
    );
    if (!response.ok) return [];

    const data = await response.json();
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

function formatPrice(amount: number, currency: string) {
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

export const metadata = {
  title: 'فروشگاه تجهیزات برق و خانه هوشمند',
  description: 'مشاهده محصولات برق، روشنایی، امنیت و تجهیزات هوشمندسازی ABDI ELECTRIC.',
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const selectedCategory = categories.find((item) => item.slug === params.category);
  const activeCategory = selectedCategory?.slug ?? '';
  const products = await getProducts(activeCategory);

  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
        <div className="eyebrow mb-4">فروشگاه ABDI ELECTRIC</div>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#0b1b2b] md:text-5xl">
              {selectedCategory?.name ?? 'محصولات و تجهیزات'}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-8 text-[#5b6878]">
              محصولات برق، روشنایی، خانه هوشمند، سیستم‌های حفاظتی و تجهیزات صنعتی
              را بررسی کنید.
            </p>
          </div>
          <Link
            href="/#categories"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#1d6fe0] hover:text-[#175bbd]"
          >
            دسته‌بندی‌ها
            <ArrowUpRight size={14} />
          </Link>
        </div>

        <nav aria-label="فیلتر دسته‌بندی محصولات" className="mt-8 flex flex-wrap gap-2">
          {categories.map((category) => {
            const active = category.slug === activeCategory;
            const href = category.slug
              ? `/products?category=${category.slug}`
              : '/products';
            return (
              <Link
                key={category.slug || 'all'}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`border px-4 py-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d6fe0] ${
                  active
                    ? 'border-[#1d6fe0] bg-[#1d6fe0] text-white'
                    : 'border-[#e2e8f0] bg-white text-[#5b6878] hover:border-[#1d6fe0] hover:text-[#1d6fe0]'
                }`}
              >
                {category.name}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8 flex items-center justify-between border-b border-[#e2e8f0] pb-4 text-xs text-[#5b6878]">
          <span>{new Intl.NumberFormat('fa-IR').format(products.length)} محصول</span>
          <span>کاتالوگ محصولات</span>
        </div>

        {products.length > 0 ? (
          <div className="mt-7 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => {
              const variant = product.variants[0];

              return (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  className="group flex flex-col border border-[#e2e8f0] bg-white transition-all hover:-translate-y-1 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d6fe0]"
                >
                  <div className="product-image relative aspect-square overflow-hidden bg-[#eef1f5]">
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
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="text-sm font-medium leading-6 text-[#0b1b2b]">
                      {product.name}
                    </h2>
                    <p className="mt-1 text-[11px] text-[#8a97a8]">
                      {product.brand?.name ?? 'ABDI ELECTRIC'}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      <span className="text-sm font-semibold text-[#0b1b2b]">
                        {variant
                          ? formatPrice(variant.price, variant.currency)
                          : 'مشاهده جزئیات'}
                      </span>
                      <ArrowLeft size={15} className="text-[#1d6fe0]" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="mt-10 border border-[#dbe3ec] bg-[#f5f7fa] p-8 text-sm leading-8 text-[#5b6878]">
            {activeCategory
              ? 'در این دسته‌بندی هنوز محصولی برای نمایش ثبت نشده است.'
              : 'در حال حاضر محصولی برای نمایش وجود ندارد. پس از انتشار محصولات در کاتالوگ، محصولات این بخش نمایش داده می‌شوند.'}
          </div>
        )}
      </main>
      <StoreFooter />
    </>
  );
}
