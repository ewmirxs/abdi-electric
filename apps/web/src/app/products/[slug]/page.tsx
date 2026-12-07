import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AddToCartButton } from '@/components/add-to-cart-button';
import { WishlistButton } from '@/components/wishlist-button';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';

export const dynamic = 'force-dynamic';

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  images: { url: string; alt: string }[];
  variants: {
    id: string;
    sku: string;
    title: string;
    price: number;
    currency: string;
    inventory?: { available: number } | null;
  }[];
  brand?: { name: string } | null;
};

async function getProduct(slug: string): Promise<Product | null> {
  try {
    const response = await fetch(
      `${process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api/v1'}/products/${slug}`,
      { next: { revalidate: 30 } },
    );
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'محصول پیدا نشد' };

  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: 'website',
      title: product.name,
      description: product.description,
      images: product.images.slice(0, 4).map((image) => ({
        url: image.url,
        alt: image.alt,
      })),
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const variant = product.variants[0];
  const available = variant?.inventory?.available;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.map((image) => image.url),
    brand: product.brand?.name
      ? { '@type': 'Brand', name: product.brand.name }
      : undefined,
    offers: variant
      ? {
          '@type': 'Offer',
          price: (variant.price / 100).toFixed(2),
          priceCurrency: variant.currency,
          availability:
            available === undefined || available === null
              ? 'https://schema.org/LimitedAvailability'
              : available > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
        }
      : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-10">
        <div className="mb-8 text-xs text-[#8a97a8]">
          <Link href="/products" className="hover:text-[#1d6fe0]">
            فروشگاه
          </Link>
          <span className="mx-2">/</span>
          <span>{product.name}</span>
        </div>

        <div className="grid gap-10 md:grid-cols-2 md:gap-14">
          <div className="grid grid-cols-2 gap-3">
            {product.images.map((image, index) => (
              <div
                key={image.url}
                className={`relative aspect-[4/5] overflow-hidden bg-[#eef1f5] ${index === 0 ? 'col-span-2' : ''}`}
              >
                <Image
                  src={image.url}
                  alt={image.alt}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>

          <div className="md:sticky md:top-8 md:self-start md:pt-5">
            <div className="eyebrow">{product.brand?.name ?? 'ABDI ELECTRIC'}</div>
            <h1 className="mt-4 text-3xl font-semibold leading-tight text-[#0b1b2b] md:text-4xl">
              {product.name}
            </h1>

            {variant && (
              <div className="mt-6 text-xl font-semibold text-[#0b1b2b]">
                {formatPrice(variant.price, variant.currency)}
              </div>
            )}

            <p className="mt-7 text-sm leading-8 text-[#5b6878]">
              {product.description}
            </p>

            {variant && (
              <div className="mt-8 border-y border-[#e2e8f0] py-5">
                <div className="text-xs text-[#8a97a8]">مدل / گزینه</div>
                <div className="mt-2 text-sm font-medium text-[#0b1b2b]">
                  {variant.title || 'استاندارد'}
                </div>
                <div className="mt-4 text-xs text-[#5b6878]">
                  {available === undefined || available === null
                    ? 'اطلاعات موجودی برای این محصول ثبت نشده است.'
                    : available > 0
                      ? `${new Intl.NumberFormat('fa-IR').format(available)} عدد موجود`
                      : 'در حال حاضر ناموجود'}
                </div>
              </div>
            )}

            {variant && available !== 0 ? (
              <AddToCartButton variantId={variant.id} className="mt-7" />
            ) : (
              <p className="mt-7 border border-[#e2e8f0] bg-[#f5f7fa] p-4 text-center text-xs text-[#5b6878]">
                {variant ? 'این محصول در حال حاضر ناموجود است.' : 'تنوع فعالی برای خرید ثبت نشده است.'}
              </p>
            )}
            <WishlistButton productId={product.id} className="mt-4" />
            <p className="mt-3 text-center text-[11px] leading-6 text-[#8a97a8]">
              افزودن محصول به سبد، موجودی را رزرو نمی‌کند؛ موجودی نهایی هنگام تسویه بررسی خواهد شد.
            </p>
          </div>
        </div>
      </main>
      <StoreFooter />
    </>
  );
}
