import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { AdminOrdersPanel } from '@/components/admin-orders-panel';

export const metadata = { title: 'مدیریت سفارش‌ها', robots: { index: false, follow: false } };

export default function AdminOrdersPage() {
  return <>
    <StoreHeader />
    <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
      <div className="eyebrow">مدیریت عبدی الکتریک</div>
      <h1 className="mb-8 mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">مدیریت سفارش‌ها</h1>
      <AdminOrdersPanel />
    </main>
    <StoreFooter />
  </>;
}
