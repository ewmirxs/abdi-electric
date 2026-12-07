'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { getErrorMessage, wishlistApi, type WishlistEntry } from '@/lib/store-api';

function formatPrice(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('fa-IR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount / 100);
  } catch {
    return new Intl.NumberFormat('fa-IR').format(amount / 100) + ' ' + currency;
  }
}

export function WishlistView() {
  const { status } = useAuth();
  const [items, setItems] = useState<WishlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await wishlistApi.list(signal);
      if (!signal?.aborted) setItems(result);
    } catch (reason) {
      if (!signal?.aborted) setError(getErrorMessage(reason));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    if (status !== 'authenticated') { setLoading(false); return; }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [status, load]);

  async function remove(productId: string) {
    setBusyId(productId); setError('');
    try {
      await wishlistApi.remove(productId);
      setItems((current) => current.filter((item) => item.productId !== productId));
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusyId(null); }
  }

  if (status === 'loading' || loading) {
    return <div aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال بارگذاری علاقه‌مندی‌ها…</div>;
  }

  if (status !== 'authenticated') {
    return <div className="border border-[#e2e8f0] bg-white p-8 text-center">
      <Heart size={28} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">برای دیدن علاقه‌مندی‌ها وارد شوید</h2>
      <p className="mt-2 text-xs leading-6 text-[#5b6878]">محصولات ذخیره‌شده به حساب کاربری شما متصل هستند.</p>
      <Link href="/account" className="solid-button mt-5">ورود یا ثبت‌نام</Link>
    </div>;
  }

  return <section>
    {error && <p role="alert" className="mb-5 border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
    {items.length === 0 ? <div className="border border-[#e2e8f0] bg-white p-10 text-center">
      <Heart size={28} className="mx-auto text-[#8a97a8]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">هنوز محصولی ذخیره نکرده‌اید</h2>
      <p className="mt-2 text-xs leading-6 text-[#5b6878]">در صفحهٔ هر محصول می‌توانید آن را به علاقه‌مندی‌ها اضافه کنید.</p>
      <Link href="/products" className="solid-button mt-5">مشاهده محصولات</Link>
    </div> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const image = item.product.images[0];
        const variant = item.product.variants[0];
        return <article key={item.id} className="flex gap-4 border border-[#e2e8f0] bg-white p-3">
          <Link href={'/products/' + item.product.slug} className="relative h-28 w-24 shrink-0 overflow-hidden bg-[#eef1f5]">
            {image ? <Image src={image.url} alt={image.alt || item.product.name} fill unoptimized sizes="96px" className="object-cover" /> : <div className="grid h-full place-items-center text-[10px] text-[#8a97a8]">ABDI</div>}
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <Link href={'/products/' + item.product.slug} className="text-sm font-medium leading-6 text-[#0b1b2b] hover:text-[#1d6fe0]">{item.product.name}</Link>
            <p className="mt-1 text-[11px] text-[#8a97a8]">{item.product.brand?.name || 'ABDI ELECTRIC'}</p>
            <p className="mt-auto pt-3 text-xs font-semibold text-[#0b1b2b]">{variant ? formatPrice(variant.price, variant.currency) : 'مشاهده جزئیات'}</p>
            <button type="button" disabled={busyId === item.productId} onClick={() => void remove(item.productId)} className="mt-2 inline-flex items-center gap-1 self-start text-[11px] text-[#a12a2a] disabled:opacity-50">
              <Trash2 size={13} />{busyId === item.productId ? 'در حال حذف…' : 'حذف از علاقه‌مندی‌ها'}
            </button>
          </div>
        </article>;
      })}
    </div>}
  </section>;
}
