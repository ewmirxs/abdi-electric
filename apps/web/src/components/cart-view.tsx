'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import {
  ApiError, CART_MAX_QUANTITY, CART_MIN_QUANTITY, cartApi,
  getErrorMessage, type Cart, type CartItem,
} from '@/lib/store-api';

function money(amount: number, currency: string) {
  const majorUnits = amount / 100;
  try {
    return new Intl.NumberFormat('fa-IR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(majorUnits);
  } catch {
    return `${majorUnits.toLocaleString('fa-IR')} ${currency}`;
  }
}
function Quantity({ item, disabled, change }: { item: CartItem; disabled: boolean; change: (id: string, quantity: number) => void }) {
  return <div className="inline-flex border border-[#dbe3ec]">
    <button type="button" aria-label="کاهش تعداد" disabled={disabled || item.quantity <= 1} onClick={() => change(item.variantId, item.quantity - 1)} className="h-9 w-9 disabled:opacity-40"><Minus size={14} className="mx-auto" /></button>
    <span className="flex h-9 min-w-10 items-center justify-center border-x border-[#dbe3ec] text-sm">{item.quantity}</span>
    <button type="button" aria-label="افزایش تعداد" disabled={disabled || item.quantity >= 99} onClick={() => change(item.variantId, item.quantity + 1)} className="h-9 w-9 disabled:opacity-40"><Plus size={14} className="mx-auto" /></button>
  </div>;
}

export function CartView() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const result = await cartApi.get(signal);
      if (!signal?.aborted) setCart(result);
    } catch (e) {
      if (signal?.aborted) return;
      setCart(null);
      setError(e instanceof ApiError && e.status === 401 ? 'برای مشاهده سبد خرید وارد حساب خود شوید.' : getErrorMessage(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setCart(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [authLoading, isAuthenticated, load]);

  async function mutate(id: string, action: () => Promise<Cart>) {
    setBusyId(id);
    setError('');
    try { setCart(await action()); }
    catch (e) { setError(getErrorMessage(e)); void load(); }
    finally { setBusyId(null); }
  }
  const change = (id: string, quantity: number) => {
    const safe = Math.min(CART_MAX_QUANTITY, Math.max(CART_MIN_QUANTITY, Math.trunc(quantity)));
    void mutate(id, () => cartApi.updateItem(id, safe));
  };
  async function clear() {
    setClearing(true);
    setError('');
    try { setCart(await cartApi.clear()); }
    catch (e) { setError(getErrorMessage(e)); void load(); }
    finally { setClearing(false); }
  }

  if (authLoading || (isAuthenticated && loading)) {
    return <section dir="rtl" aria-busy="true" className="mx-auto max-w-3xl border border-[#e2e8f0] bg-white p-8"><div className="h-5 w-36 animate-pulse bg-[#eef1f5]" /><p className="mt-6 text-xs text-[#5b6878]">در حال بارگذاری سبد خرید…</p></section>;
  }
  if (!isAuthenticated) {
    return <section dir="rtl" className="mx-auto max-w-lg border border-[#e2e8f0] bg-white p-8 text-center">
      <ShoppingCart size={26} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-base font-semibold text-[#0b1b2b]">برای مشاهده سبد خرید وارد شوید</h2>
      <p className="mt-3 text-xs leading-6 text-[#5b6878]">سبد خرید به حساب کاربری شما متصل است.</p>
      <Link href="/account" className="solid-button mt-6">ورود یا ثبت‌نام</Link>
    </section>;
  }
  if (error && !cart) {
    return <section dir="rtl" role="alert" className="mx-auto max-w-lg border border-[#f0c2c2] bg-[#fdf2f2] p-8 text-center"><p className="text-sm text-[#a12a2a]">{error}</p><button onClick={() => void load()} className="outline-button mt-5">تلاش دوباره</button></section>;
  }
  const items = cart?.items ?? [];
  if (!items.length) {
    return <section dir="rtl" className="mx-auto max-w-lg border border-[#e2e8f0] bg-white p-8 text-center">
      <ShoppingCart size={26} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-base font-semibold text-[#0b1b2b]">سبد خرید شما خالی است</h2>
      <p className="mt-3 text-xs leading-6 text-[#5b6878]">برای افزودن محصول، از کاتالوگ انتخاب کنید.</p>
      <Link href="/products" className="solid-button mt-6">مشاهده محصولات</Link>
    </section>;
  }
  return <section dir="rtl" className="mx-auto max-w-3xl">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold text-[#0b1b2b]">سبد خرید</h2><p className="mt-2 text-xs text-[#5b6878]">{cart?.itemCount ?? items.length} قلم در سبد</p></div>
      <button type="button" onClick={clear} disabled={clearing || !!busyId} className="inline-flex items-center gap-2 border border-[#f0c2c2] px-4 py-2.5 text-xs text-[#a12a2a] disabled:opacity-50"><Trash2 size={14} />{clearing ? 'در حال خالی کردن…' : 'خالی کردن سبد'}</button>
    </header>
    {error && <p role="alert" className="mb-4 border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
    <ul className="space-y-4">
      {items.map((item) => {
        const available = item.variant.inventory?.available ?? null;
        const over = available !== null && item.quantity > available;
        return <li key={item.id} className="flex gap-4 border border-[#e2e8f0] bg-white p-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden bg-[#f5f7fa]">
            {item.variant.product.image?.url
              ? <img src={item.variant.product.image.url} alt={item.variant.product.image.alt || item.variant.product.name} className="h-full w-full object-cover" />
              : <span className="text-[10px] text-[#8a97a8]">بدون تصویر</span>}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-2">
              <div><Link href={`/products/${item.variant.product.slug}`} className="text-sm font-medium text-[#0b1b2b] hover:text-[#1d6fe0]">{item.variant.product.name}</Link>
                <p className="mt-2 text-[11px] text-[#8a97a8]">SKU: {item.variant.sku} · {item.variant.title}{item.variant.product.brand?.name ? ` · ${item.variant.product.brand.name}` : ''}</p></div>
              <button type="button" aria-label="حذف محصول" disabled={busyId === item.variantId} onClick={() => void mutate(item.variantId, () => cartApi.removeItem(item.variantId))} className="h-8 w-8 text-[#a12a2a] disabled:opacity-40"><Trash2 size={15} /></button>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Quantity item={item} disabled={busyId === item.variantId || !!busyId} change={change} />
              <div className="text-left"><p className="text-sm font-semibold text-[#0b1b2b]">{money(item.lineTotal, item.currency)}</p><p className="mt-1 text-[11px] text-[#8a97a8]">هر واحد: {money(item.unitPrice, item.currency)}</p></div>
            </div>
            {over && <p className="mt-3 flex gap-2 bg-[#fffaf0] p-3 text-[11px] leading-6 text-[#8a5a12]"><AlertTriangle size={14} className="mt-1 shrink-0" />تعداد درخواستی از موجودی اعلام‌شده ({available}) بیشتر است؛ موجودی نهایی باید هنگام تسویه بررسی شود.</p>}
            {!item.variant.isActive && <p className="mt-3 text-[11px] text-[#a12a2a]">این تنوع محصول غیرفعال شده است.</p>}
          </div>
        </li>;
      })}
    </ul>
    <div className="mt-6 border border-[#e2e8f0] bg-white p-5">
      <h3 className="text-sm font-semibold text-[#0b1b2b]">جمع سبد خرید</h3>
      <dl className="mt-4 space-y-3">{Object.entries(cart?.subtotalByCurrency ?? {}).map(([currency, amount]) => <div key={currency} className="flex justify-between text-sm"><dt className="text-[#5b6878]">جمع جزء ({currency})</dt><dd className="font-semibold text-[#0b1b2b]">{money(amount, currency)}</dd></div>)}</dl>
      <p className="mt-5 border-t border-[#e2e8f0] pt-4 text-[11px] leading-6 text-[#8a97a8]">هزینه ارسال، مالیات و پرداخت در این مرحله محاسبه نمی‌شود. افزودن به سبد موجودی را رزرو نمی‌کند و موجودی باید هنگام تسویه بررسی شود.</p>
    </div>
    <Link href="/products" className="outline-button mt-5">ادامه خرید</Link>
  </section>;
}
