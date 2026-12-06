import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';

type P = {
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

async function getProduct(slug: string): Promise<P | null> {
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Product not found' };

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
  const available = variant?.inventory?.available ?? 0;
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
            available > 0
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
      <main className="shell py-10">
        <div className="mb-8 text-[10px] uppercase tracking-widest text-[#888d83]">
          <Link href="/products">Collection</Link> / {product.name}
        </div>
        <div className="grid gap-12 md:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            {product.images.map((image, index) => (
              <div
                key={image.url}
                className={`relative aspect-[4/5] bg-[#eeeee9] ${index === 0 ? 'col-span-2' : ''}`}
              >
                <Image
                  src={image.url}
                  alt={image.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
          <div className="md:sticky md:top-8 md:self-start md:pt-8">
            <div className="eyebrow">{product.brand?.name ?? 'Product details'}</div>
            <h1 className="serif mt-4 text-5xl font-normal">{product.name}</h1>
            {variant && (
              <div className="mt-5 text-lg">
                {new Intl.NumberFormat('en-US', {
                  style: 'currency',
                  currency: variant.currency,
                }).format(variant.price / 100)}
              </div>
            )}
            <p className="mt-8 text-sm leading-8 text-[#777b73]">
              {product.description}
            </p>
            <div className="section-rule mt-8 pt-6">
              <div className="mb-3 text-[10px] uppercase tracking-widest">
                Selected option
              </div>
              <div className="border border-[#d9dbd2] p-4 text-xs">
                {variant?.title ?? 'Standard'}
              </div>
              <div className="mt-4 text-[11px] text-[#777b73]">
                {variant?.inventory
                  ? available > 0
                    ? `${available} available`
                    : 'Out of stock'
                  : 'Availability confirmed at checkout'}
              </div>
              <button
                disabled
                className="solid-button mt-7 w-full cursor-not-allowed opacity-50"
                title="Cart and checkout API is not yet implemented"
              >
                Add to bag — checkout integration pending
              </button>
              <p className="mt-4 text-center text-[10px] text-[#92968e]">
                Secure checkout will be enabled after the order and payment workflow is complete.
              </p>
            </div>
          </div>
        </div>
      </main>
      <StoreFooter />
    </>
  );
}
