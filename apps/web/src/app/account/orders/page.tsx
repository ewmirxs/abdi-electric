import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { OrdersView } from '@/components/orders-view';

export const metadata = { title: 'سفارش‌های من', robots: { index: false, follow: false } };

export default function CustomerOrdersPage() {
  return <>
    <StoreHeader />
    <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
      <div className="eyebrow">حساب کاربری عبدی الکتریک</div>
      <h1 className="mb-8 mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">سفارش‌های من</h1>
      <OrdersView />
    </main>
    <StoreFooter />
  </>;
}
