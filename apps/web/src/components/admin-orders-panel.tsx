'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, RefreshCw, ShieldAlert, ClipboardList } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { adminApi, getErrorMessage, type AdminOrder, type AdminOrderDetail } from '@/lib/store-api';
import { formatStoreMoney } from '@/lib/money';

const statusLabels: Record<string, string> = {
  PENDING: 'در انتظار تأیید',
  PAYMENT_PENDING: 'در انتظار پرداخت', PAYMENT_REVIEW: 'نیازمند بررسی پرداخت',
  PAID: 'پرداخت‌شده',
  PROCESSING: 'در حال آماده‌سازی',
  SHIPPED: 'ارسال‌شده',
  DELIVERED: 'تحویل‌شده',
  CANCELLED: 'لغوشده',
  REFUNDED: 'مستردشده',
};
const statuses = Object.keys(statusLabels);

function money(amount: number, currency: string) {
  return formatStoreMoney(amount, currency);
}

export function AdminOrdersPanel() {
  const { status: authStatus, user } = useAuth();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedOrder, setExpandedOrder] = useState<AdminOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [fulfillmentLoading, setFulfillmentLoading] = useState(false);
  const [carrier, setCarrier] = useState('manual');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setExpandedOrder(null);
    setDetailError('');
    try {
      setOrders(await adminApi.orders(status || undefined));
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [status]);

  async function toggleDetails(number: string) {
    if (expandedOrder?.number === number) {
      setExpandedOrder(null);
      return;
    }
    setDetailLoading(true);
    setDetailError('');
    try {
      setExpandedOrder(await adminApi.order(number));
    } catch (reason) {
      setDetailError(getErrorMessage(reason));
    } finally {
      setDetailLoading(false);
    }
  }

  async function updateFulfillment(nextStatus: 'PROCESSING' | 'SHIPPED' | 'DELIVERED') {
    if (!expandedOrder) return;
    setFulfillmentLoading(true);
    setDetailError('');
    try {
      await adminApi.updateOrderStatus(expandedOrder.number, {
        status: nextStatus,
        ...(nextStatus === 'SHIPPED' ? { carrier, trackingNumber, trackingUrl } : {}),
      });
      setOrders(await adminApi.orders(status || undefined));
      setExpandedOrder(await adminApi.order(expandedOrder.number));
    } catch (reason) {
      setDetailError(getErrorMessage(reason));
    } finally {
      setFulfillmentLoading(false);
    }
  }

  useEffect(() => {
    if (authStatus === 'authenticated' && user?.roles?.includes('ADMIN')) void load();
    else if (authStatus !== 'loading') setLoading(false);
  }, [authStatus, user, load]);

  const expandedAddress = expandedOrder?.shippingAddressSnapshot ?? expandedOrder?.shippingAddress;

  if (authStatus === 'loading') {
    return <div aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال بررسی دسترسی مدیر…</div>;
  }
  if (authStatus !== 'authenticated') {
    return <div className="border border-[#e2e8f0] bg-white p-8 text-center"><ShieldAlert size={28} className="mx-auto text-[#1d6fe0]" /><h2 className="mt-4 text-sm font-semibold">ورود مدیر لازم است</h2><Link href="/account" className="solid-button mt-5">ورود به حساب</Link></div>;
  }
  if (!user?.roles?.includes('ADMIN')) {
    return <div className="border border-[#f0c2c2] bg-white p-8 text-center"><ShieldAlert size={28} className="mx-auto text-[#a12a2a]" /><h2 className="mt-4 text-sm font-semibold">دسترسی مدیریت ندارید</h2><Link href="/admin" className="outline-button mt-5">بازگشت به مدیریت</Link></div>;
  }

  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="text-xs text-[#5b6878]">وضعیت سفارش
        <select value={status} onChange={event => setStatus(event.target.value)} className="mr-2 border border-[#dbe3ec] bg-white px-3 py-2 text-xs">
          <option value="">همه سفارش‌ها</option>
          {statuses.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 text-xs text-[#1d6fe0] disabled:opacity-50"><RefreshCw size={13} />به‌روزرسانی</button>
    </div>
    {error && <p role="alert" className="border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
    {loading ? <p aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال دریافت سفارش‌ها…</p>
      : orders.length === 0 ? <div className="border border-[#e2e8f0] bg-white p-10 text-center"><ClipboardList size={28} className="mx-auto text-[#8a97a8]" /><p className="mt-3 text-xs text-[#8a97a8]">سفارشی برای نمایش وجود ندارد.</p></div>
      : <div className="space-y-3">
        {orders.map(order => <article key={order.id} className="border border-[#e2e8f0] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-[11px] text-[#8a97a8]">شماره سفارش</p><h2 dir="ltr" className="mt-1 text-sm font-semibold text-[#0b1b2b]">{order.number}</h2><p dir="ltr" className="mt-1 text-right text-[11px] text-[#5b6878]">{order.email}</p></div>
            <span className="bg-[#eef5ff] px-3 py-2 text-[10px] font-medium text-[#1d6fe0]">{statusLabels[order.status] || order.status}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#edf0f4] pt-4 text-xs sm:grid-cols-3">
            <div><p className="text-[10px] text-[#8a97a8]">مبلغ نهایی</p><strong className="mt-1 block">{money(order.grandTotal, order.currency)}</strong></div>
            <div><p className="text-[10px] text-[#8a97a8]">تعداد ردیف کالا</p><strong className="mt-1 block">{order._count.items.toLocaleString('fa-IR')}</strong></div>
            <div><p className="text-[10px] text-[#8a97a8]">تاریخ ثبت</p><strong className="mt-1 block">{new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}</strong></div>
          </div>
          {order.payments.length > 0 && <p className="mt-3 text-[11px] text-[#5b6878]">پرداخت: {order.payments.map(payment => payment.provider + ' · ' + payment.status).join('، ')}</p>}
          {order.shipments.length > 0 && <p className="mt-2 text-[11px] text-[#5b6878]">ارسال: {order.shipments.map(shipment => shipment.provider + ' · ' + shipment.status).join('، ')}</p>}
          <button type="button" onClick={() => void toggleDetails(order.number)} disabled={detailLoading} className="mt-4 inline-flex items-center gap-2 border border-[#dbe3ec] px-3 py-2 text-[11px] text-[#1d6fe0] disabled:opacity-50">
            <ChevronDown size={13} />{expandedOrder?.number === order.number ? 'بستن جزئیات' : 'مشاهده جزئیات'}
          </button>
          {detailLoading && <p className="mt-3 text-[11px] text-[#8a97a8]">در حال دریافت جزئیات سفارش…</p>}
          {detailError && <p role="alert" className="mt-3 text-[11px] text-[#a12a2a]">{detailError}</p>}
          {expandedOrder?.number === order.number && <div className="mt-4 space-y-4 border-t border-[#edf0f4] pt-4">
            <div><h3 className="text-xs font-semibold text-[#0b1b2b]">اقلام سفارش</h3>
              <ul className="mt-2 divide-y divide-[#edf0f4]">
                {expandedOrder.items.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-[11px]">
                  <span>{item.title} · {item.sku} · تعداد {item.quantity.toLocaleString('fa-IR')}</span>
                  <strong>{money(item.total, expandedOrder.currency)}</strong>
                </li>)}
              </ul>
            </div>
            {expandedOrder.shippingServiceName && <p className="text-[11px] text-[#5b6878]">روش ارسال: {expandedOrder.shippingServiceName}</p>}
            {expandedAddress && <div><h3 className="text-xs font-semibold text-[#0b1b2b]">نشانی تحویل</h3>
              <p className="mt-2 text-[11px] leading-6 text-[#5b6878]">{expandedAddress.recipient} · {expandedAddress.phone || 'بدون شماره تماس'}<br />{expandedAddress.line1}{expandedAddress.line2 ? '، ' + expandedAddress.line2 : ''}<br />{[expandedAddress.city, expandedAddress.region, expandedAddress.postalCode, expandedAddress.countryCode].filter(Boolean).join(' · ')}</p>
            </div>}
            <div className="border-t border-[#edf0f4] pt-4">
              <h3 className="text-xs font-semibold text-[#0b1b2b]">گردش آماده‌سازی و ارسال</h3>
              {expandedOrder.status === 'PAID' && <button type="button" disabled={fulfillmentLoading} onClick={() => void updateFulfillment('PROCESSING')} className="mt-3 border border-[#dbe3ec] px-3 py-2 text-[11px] text-[#1d6fe0] disabled:opacity-50">شروع آماده‌سازی سفارش</button>}
              {expandedOrder.status === 'PROCESSING' && <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input value={carrier} onChange={event => setCarrier(event.target.value)} maxLength={64} placeholder="شرکت حمل / روش ارسال" className="border border-[#dbe3ec] px-3 py-2 text-xs" />
                <input value={trackingNumber} onChange={event => setTrackingNumber(event.target.value)} maxLength={128} placeholder="شماره مرسوله" className="border border-[#dbe3ec] px-3 py-2 text-xs" />
                <input value={trackingUrl} onChange={event => setTrackingUrl(event.target.value)} type="url" maxLength={2048} placeholder="لینک رهگیری HTTPS" className="border border-[#dbe3ec] px-3 py-2 text-xs sm:col-span-2" />
                <button type="button" disabled={fulfillmentLoading || !carrier.trim() || !trackingNumber.trim() || !trackingUrl.trim()} onClick={() => void updateFulfillment('SHIPPED')} className="border border-[#dbe3ec] px-3 py-2 text-[11px] text-[#1d6fe0] disabled:opacity-50">ثبت ارسال و اطلاعات رهگیری</button>
              </div>}
              {expandedOrder.status === 'SHIPPED' && <button type="button" disabled={fulfillmentLoading} onClick={() => void updateFulfillment('DELIVERED')} className="mt-3 border border-[#dbe3ec] px-3 py-2 text-[11px] text-[#1d6fe0] disabled:opacity-50">ثبت تحویل سفارش</button>}
              {expandedOrder.status === 'PAYMENT_REVIEW' && <p className="mt-3 text-[11px] leading-6 text-[#a12a2a]">پرداخت پس از لغو رزرو تأیید شده است؛ این سفارش نیازمند بررسی دستی و تصمیم درباره استرداد وجه است.</p>}
            </div>
            <div><h3 className="text-xs font-semibold text-[#0b1b2b]">ریز مبالغ</h3>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                <div><dt className="text-[#8a97a8]">جمع کالاها</dt><dd>{money(expandedOrder.subtotal, expandedOrder.currency)}</dd></div>
                <div><dt className="text-[#8a97a8]">تخفیف</dt><dd>{money(expandedOrder.discountTotal, expandedOrder.currency)}</dd></div>
                <div><dt className="text-[#8a97a8]">ارسال</dt><dd>{money(expandedOrder.shippingTotal, expandedOrder.currency)}</dd></div>
                <div><dt className="text-[#8a97a8]">مالیات</dt><dd>{money(expandedOrder.taxTotal, expandedOrder.currency)}</dd></div>
              </dl>
            </div>
          </div>}
        </article>)}
      </div>}
    <p className="text-[10px] leading-6 text-[#8a97a8]">این بخش فعلاً فقط‌خواندنی است؛ تغییر وضعیت سفارش و عملیات پرداخت/ارسال تا زمان تکمیل گردش‌کارهای امن غیرفعال نگه داشته شده‌اند.</p>
  </section>;
}
