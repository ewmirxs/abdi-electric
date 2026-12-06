'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, MapPin, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { addressApi, checkoutApi, getErrorMessage, type CheckoutPreview, type CustomerAddress, type ShippingRateOption } from '@/lib/store-api';

function money(amount: number, currency: string) {
  try { return new Intl.NumberFormat('fa-IR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount / 100); }
  catch { return new Intl.NumberFormat('fa-IR').format(amount / 100) + ' ' + currency; }
}

export function CheckoutView() {
  const { status } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressId, setAddressId] = useState('');
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [rates, setRates] = useState<ShippingRateOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shippingMessage, setShippingMessage] = useState('');

  useEffect(() => {
    if (status === 'loading') return;
    if (status !== 'authenticated') { setAddressesLoading(false); return; }
    let active = true;
    void addressApi.list().then((result) => {
      if (!active) return;
      setAddresses(result);
      setAddressId(result.find((item) => item.isDefault)?.id ?? result[0]?.id ?? '');
    }).catch((reason) => {
      if (active) setError(getErrorMessage(reason));
    }).finally(() => {
      if (active) setAddressesLoading(false);
    });
    return () => { active = false; };
  }, [status]);

  useEffect(() => {
    if (status !== 'authenticated' || !addressId) {
      setPreview(null); setRates([]); return;
    }
    let active = true;
    setLoading(true); setError(''); setShippingMessage(''); setPreview(null); setRates([]);
    void (async () => {
      try {
        const result = await checkoutApi.preview(addressId);
        if (!active) return;
        setPreview(result);
        try {
          const quote = await checkoutApi.shippingRates(addressId);
          if (active) setRates(quote.rates);
        } catch (reason) {
          if (active) setShippingMessage(getErrorMessage(reason));
        }
      } catch (reason) {
        if (active) setError(getErrorMessage(reason));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [status, addressId]);

  if (status === 'loading' || addressesLoading) {
    return <div aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال آماده‌سازی تسویه…</div>;
  }
  if (status !== 'authenticated') {
    return <div className="border border-[#e2e8f0] bg-white p-8 text-center">
      <ShieldCheck size={28} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">برای ادامه تسویه وارد حساب شوید</h2>
      <Link href="/account" className="solid-button mt-5">ورود یا ثبت‌نام</Link>
    </div>;
  }
  if (!addresses.length) {
    return <div className="border border-[#e2e8f0] bg-white p-8 text-center">
      <MapPin size={28} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">ابتدا یک نشانی تحویل ثبت کنید</h2>
      <Link href="/account" className="solid-button mt-5">مدیریت نشانی‌ها</Link>
    </div>;
  }

  return <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
    <section className="space-y-5">
      <div className="border border-[#e2e8f0] bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0b1b2b]"><MapPin size={16} className="text-[#1d6fe0]" />نشانی تحویل</h2>
        <select value={addressId} onChange={e => setAddressId(e.target.value)} className="mt-4 w-full border border-[#dbe3ec] bg-white px-3 py-3 text-sm">
          {addresses.map(address => <option key={address.id} value={address.id}>{address.label || address.recipient} — {address.city} · {address.postalCode}{address.isDefault ? ' (پیش‌فرض)' : ''}</option>)}
        </select>
        {addresses.find(address => address.id === addressId) && <p className="mt-3 text-xs leading-6 text-[#5b6878]">{addresses.find(address => address.id === addressId)!.recipient} · {addresses.find(address => address.id === addressId)!.line1} · {addresses.find(address => address.id === addressId)!.city}</p>}
        <Link href="/account" className="mt-3 inline-block text-[11px] text-[#1d6fe0]">افزودن یا مدیریت نشانی‌ها</Link>
      </div>

      <div className="border border-[#e2e8f0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0b1b2b]">روش‌های ارسال</h2>
        {loading ? <p className="mt-4 text-xs text-[#8a97a8]">در حال دریافت پیش‌فاکتور و نرخ ارسال…</p>
          : rates.length ? <ul className="mt-4 space-y-3">{rates.map(rate => <li key={rate.serviceCode} className="flex justify-between gap-3 border-b border-[#edf0f4] pb-3 text-xs"><span>{rate.serviceName}{rate.estimatedDays ? ' · ' + rate.estimatedDays + ' روز کاری' : ''}</span><strong>{money(rate.amount, rate.currency)}</strong></li>)}</ul>
          : <p className="mt-3 flex gap-2 bg-[#fffaf0] p-3 text-xs leading-6 text-[#8a5a12]"><AlertTriangle size={15} className="mt-1 shrink-0" />{shippingMessage || 'سرویس ارسال هنوز پیکربندی نشده است؛ نرخ ارسال در حال حاضر قابل دریافت نیست.'}</p>}
      </div>
    </section>

    <aside className="h-fit border border-[#e2e8f0] bg-white p-5">
      <h2 className="text-sm font-semibold text-[#0b1b2b]">خلاصه سفارش</h2>
      {error && <p role="alert" className="mt-4 border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
      {loading && <p className="mt-4 text-xs text-[#8a97a8]">در حال بررسی اقلام…</p>}
      {preview && <>
        <ul className="mt-4 space-y-3">{preview.items.map(item => <li key={item.variantId} className="flex justify-between gap-3 text-xs"><span className="leading-6 text-[#5b6878]">{item.productName} · {item.quantity} عدد</span><strong className="shrink-0 text-[#0b1b2b]">{money(item.lineTotal, item.currency)}</strong></li>)}</ul>
        <div className="mt-4 flex justify-between border-t border-[#edf0f4] pt-4 text-sm"><span className="text-[#5b6878]">جمع کالاها</span><strong>{money(preview.subtotal, preview.currency)}</strong></div>
        <p className="mt-3 text-[11px] text-[#8a97a8]">وزن ثبت‌شده اقلام: {preview.totalWeightGrams.toLocaleString('fa-IR')} گرم</p>
      </>}
      <div className="mt-5 border-t border-[#edf0f4] pt-4">
        <p className="flex items-start gap-2 text-[11px] leading-6 text-[#8a97a8]"><ShieldCheck size={14} className="mt-1 shrink-0" />تا زمان اتصال درگاه پرداخت و سرویس ارسال، ثبت سفارش و دریافت وجه غیرفعال است. هنوز سفارشی ساخته یا موجودی‌ای رزرو نشده است.</p>
        <button type="button" disabled className="solid-button mt-4 w-full justify-center opacity-50">ثبت سفارش پس از اتصال درگاه</button>
        <Link href="/cart" className="outline-button mt-3 w-full justify-center">بازگشت به سبد خرید</Link>
      </div>
    </aside>
  </div>;
}
