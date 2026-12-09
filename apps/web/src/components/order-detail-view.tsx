'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, ClipboardList, ExternalLink, MapPin, PackageCheck } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { getErrorMessage, ordersApi, type CustomerOrder } from '@/lib/store-api';
import { formatStoreMoney } from '@/lib/money';

const orderStatus: Record<string, string> = {
  PENDING: 'در انتظار تأیید', PAYMENT_PENDING: 'در انتظار پرداخت', PAYMENT_REVIEW: 'نیازمند بررسی پرداخت', PAID: 'پرداخت‌شده',
  PROCESSING: 'در حال آماده‌سازی', SHIPPED: 'ارسال‌شده', DELIVERED: 'تحویل‌شده',
  CANCELLED: 'لغوشده', REFUNDED: 'مستردشده',
};
const paymentStatus: Record<string, string> = {
  INITIATED: 'ایجادشده', REQUIRES_ACTION: 'نیازمند اقدام', SUCCEEDED: 'موفق',
  FAILED: 'ناموفق', REFUNDED: 'برگشت‌خورده',
};
function money(amount: number, currency: string) {
  return formatStoreMoney(amount, currency);
}
function safeTrackingUrl(value: string | null) {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null; }
  catch { return null; }
}

export function OrderDetailView() {
  const { status } = useAuth();
  const params = useParams<{ number: string }>();
  const number = params.number;
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (status === 'loading') return;
    if (status !== 'authenticated') { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true); setError('');
    void ordersApi.get(number, controller.signal).then(setOrder).catch(reason => {
      if (!controller.signal.aborted) setError(getErrorMessage(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status, number]);

  if (status === 'loading' || loading) return <div aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال دریافت جزئیات سفارش…</div>;
  if (status !== 'authenticated') return <div className="border border-[#e2e8f0] bg-white p-8 text-center"><ClipboardList size={28} className="mx-auto text-[#1d6fe0]" /><h2 className="mt-4 text-sm font-semibold">برای مشاهده سفارش وارد شوید</h2><Link href="/account" className="solid-button mt-5">ورود به حساب</Link></div>;
  if (error || !order) return <div className="border border-[#e2e8f0] bg-white p-8 text-center"><p role="alert" className="text-xs text-[#a12a2a]">{error || 'سفارش پیدا نشد.'}</p><Link href="/account/orders" className="solid-button mt-5">بازگشت به سفارش‌ها</Link></div>;

  const deliveryAddress = order.shippingAddressSnapshot ?? order.shippingAddress;

  return <section className="space-y-5">
    <Link href="/account/orders" className="inline-flex items-center gap-2 text-xs text-[#1d6fe0]"><ArrowRight size={15} />بازگشت به سفارش‌ها</Link>
    <article className="border border-[#e2e8f0] bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf0f4] pb-5">
        <div><p className="text-xs text-[#8a97a8]">شماره سفارش</p><h2 dir="ltr" className="mt-1 text-lg font-semibold text-[#0b1b2b]">{order.number}</h2><p className="mt-1 text-[11px] text-[#8a97a8]">{new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(order.createdAt))}</p></div>
        <span className="bg-[#eef5ff] px-3 py-2 text-[11px] font-medium text-[#1d6fe0]">{orderStatus[order.status] || order.status}</span>
      </div>
      <div className="mt-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0b1b2b]"><PackageCheck size={16} />اقلام سفارش</h3>
        <div className="mt-3 divide-y divide-[#edf0f4]">
          {order.items.map(item => <div key={item.id} className="flex items-start justify-between gap-4 py-4 text-xs"><div><p className="font-medium leading-6 text-[#0b1b2b]">{item.title}</p><p className="text-[11px] text-[#8a97a8]">{item.sku} · تعداد {new Intl.NumberFormat('fa-IR').format(item.quantity)}</p><p className="mt-1 text-[11px] text-[#8a97a8]">قیمت واحد: {money(item.unitPrice, order.currency)}</p></div><strong className="shrink-0">{money(item.total, order.currency)}</strong></div>)}
        </div>
      </div>
      <div className="mt-4 border-t border-[#edf0f4] pt-4">
        <h3 className="text-sm font-semibold text-[#0b1b2b]">صورتحساب</h3>
        <dl className="mt-3 space-y-3 text-xs">
          <div className="flex justify-between"><dt className="text-[#5b6878]">جمع کالاها</dt><dd>{money(order.subtotal, order.currency)}</dd></div>
          <div className="flex justify-between"><dt className="text-[#5b6878]">تخفیف</dt><dd>{money(order.discountTotal, order.currency)}</dd></div>
          <div className="flex justify-between"><dt className="text-[#5b6878]">هزینه ارسال</dt><dd>{money(order.shippingTotal, order.currency)}</dd></div>
          <div className="flex justify-between"><dt className="text-[#5b6878]">مالیات</dt><dd>{money(order.taxTotal, order.currency)}</dd></div>
          <div className="flex justify-between border-t border-[#edf0f4] pt-3 text-sm font-semibold"><dt>مبلغ نهایی</dt><dd>{money(order.grandTotal, order.currency)}</dd></div>
        </dl>
      </div>
      {order.shippingServiceName && <div className="mt-5 border-t border-[#edf0f4] pt-5"><h3 className="text-sm font-semibold text-[#0b1b2b]">روش ارسال</h3><p className="mt-2 text-xs text-[#5b6878]">{order.shippingServiceName}</p></div>}
      {deliveryAddress && <div className="mt-5 border-t border-[#edf0f4] pt-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-[#0b1b2b]"><MapPin size={16} />نشانی تحویل</h3><p className="mt-3 text-xs leading-7 text-[#5b6878]">{deliveryAddress.recipient} · {deliveryAddress.phone || 'بدون شماره تماس'}<br />{deliveryAddress.line1}{deliveryAddress.line2 ? '، ' + deliveryAddress.line2 : ''}<br />{[deliveryAddress.city, deliveryAddress.region, deliveryAddress.postalCode, deliveryAddress.countryCode].filter(Boolean).join(' · ')}</p></div>}
      {order.payments.length > 0 && <div className="mt-5 border-t border-[#edf0f4] pt-5"><h3 className="text-sm font-semibold text-[#0b1b2b]">پرداخت‌ها</h3><ul className="mt-3 space-y-2">{order.payments.map(payment => <li key={payment.id} className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-[#5b6878]">{payment.provider} · {paymentStatus[payment.status] || payment.status}</span><strong>{money(payment.amount, payment.currency)}</strong></li>)}</ul></div>}
      {order.shipments.length > 0 && <div className="mt-5 border-t border-[#edf0f4] pt-5"><h3 className="text-sm font-semibold text-[#0b1b2b]">رهگیری مرسوله</h3><ul className="mt-3 space-y-3">{order.shipments.map(shipment => { const url = safeTrackingUrl(shipment.trackingUrl); return <li key={shipment.id} className="text-xs text-[#5b6878]"><p>{shipment.provider} · {shipment.status}</p>{shipment.trackingNumber && <p dir="ltr" className="mt-1 text-right">کد رهگیری: {shipment.trackingNumber}</p>}{url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[#1d6fe0]">پیگیری مرسوله <ExternalLink size={12} /></a>}</li>; })}</ul></div>}
    </article>
  </section>;
}
