'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, ExternalLink, PackageCheck } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { getErrorMessage, ordersApi, type CustomerOrder } from '@/lib/store-api';
import { formatStoreMoney } from '@/lib/money';

const orderStatus: Record<string, string> = {
  PENDING: 'در انتظار تأیید',
  PAYMENT_PENDING: 'در انتظار پرداخت', PAYMENT_REVIEW: 'نیازمند بررسی پرداخت',
  PAID: 'پرداخت‌شده',
  PROCESSING: 'در حال آماده‌سازی',
  SHIPPED: 'ارسال‌شده',
  DELIVERED: 'تحویل‌شده',
  CANCELLED: 'لغوشده',
  REFUNDED: 'مستردشده',
};
const paymentStatus: Record<string, string> = {
  INITIATED: 'ایجادشده',
  REQUIRES_ACTION: 'نیازمند اقدام',
  SUCCEEDED: 'موفق',
  FAILED: 'ناموفق',
  REFUNDED: 'برگشت‌خورده',
};

function money(amount: number, currency: string) {
  return formatStoreMoney(amount, currency);
}
function date(value: string) {
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value));
}
function addressSummary(order: CustomerOrder) {
  const address = order.shippingAddressSnapshot ?? order.shippingAddress;
  return address ? `${address.recipient}، ${address.line1}، ${address.city}` : null;
}
function safeTrackingUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch { return null; }
}

export function OrdersView() {
  const { status } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await ordersApi.list(signal);
      if (!signal?.aborted) setOrders(result);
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

  if (status === 'loading' || loading) {
    return <div aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال دریافت سفارش‌ها…</div>;
  }

  if (status !== 'authenticated') {
    return <div className="border border-[#e2e8f0] bg-white p-8 text-center">
      <ClipboardList size={28} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">برای مشاهده سفارش‌ها وارد شوید</h2>
      <Link href="/account" className="solid-button mt-5">ورود یا ثبت‌نام</Link>
    </div>;
  }

  return <section>
    {error && <p role="alert" className="mb-5 border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
    {orders.length === 0 ? <div className="border border-[#e2e8f0] bg-white p-10 text-center">
      <PackageCheck size={30} className="mx-auto text-[#8a97a8]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">هنوز سفارشی ثبت نشده است</h2>
      <p className="mt-2 text-xs leading-6 text-[#5b6878]">پس از ثبت سفارش، وضعیت و جزئیات آن در این بخش نمایش داده می‌شود.</p>
      <Link href="/products" className="solid-button mt-5">مشاهده محصولات</Link>
    </div> : <div className="space-y-4">
      <p className="text-[11px] text-[#8a97a8]">آخرین {orders.length} سفارش</p>
      {orders.map((order) => <article key={order.id} className="border border-[#e2e8f0] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf0f4] pb-4">
          <div>
            <p className="text-xs text-[#8a97a8]">شماره سفارش</p>
            <Link href={`/account/orders/${encodeURIComponent(order.number)}`} dir="ltr" className="mt-1 inline-block text-sm font-semibold text-[#1d6fe0] hover:underline">{order.number}</Link>
            <p className="mt-1 text-[11px] text-[#8a97a8]">{date(order.createdAt)}</p>
          </div>
          <span className="bg-[#eef5ff] px-3 py-2 text-[11px] font-medium text-[#1d6fe0]">{orderStatus[order.status] || order.status}</span>
        </div>
        <div className="mt-4 space-y-3">
          {order.items.map((item) => <div key={item.id} className="flex items-start justify-between gap-3 text-xs">
            <div className="min-w-0">
              <p className="font-medium leading-6 text-[#0b1b2b]">{item.title}</p>
              <p className="text-[10px] text-[#8a97a8]">{item.sku} · تعداد {new Intl.NumberFormat('fa-IR').format(item.quantity)}</p>
            </div>
            <span className="shrink-0 text-[#5b6878]">{money(item.total, order.currency)}</span>
          </div>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0f4] pt-4">
          <span className="text-xs text-[#5b6878]">مبلغ نهایی</span>
          <strong className="text-sm text-[#0b1b2b]">{money(order.grandTotal, order.currency)}</strong>
        </div>
        {order.payments[0] && <p className="mt-3 text-[11px] text-[#5b6878]">وضعیت پرداخت: {paymentStatus[order.payments[0].status] || order.payments[0].status}</p>}
        {order.shipments.map((shipment) => {
          const trackingUrl = safeTrackingUrl(shipment.trackingUrl);
          return <div key={shipment.id} className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#edf0f4] pt-3 text-[11px] text-[#5b6878]">
            <span>ارسال: {shipment.status}</span>
            {shipment.trackingNumber && <span dir="ltr">کد رهگیری: {shipment.trackingNumber}</span>}
            {trackingUrl && <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#1d6fe0]">پیگیری مرسوله <ExternalLink size={11} /></a>}
          </div>;
        })}
        {addressSummary(order) && <p className="mt-3 border-t border-[#edf0f4] pt-3 text-[11px] leading-6 text-[#8a97a8]">نشانی تحویل: {addressSummary(order)}</p>}
      </article>)}
    </div>}
  </section>;
}
