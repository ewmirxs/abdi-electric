import Link from 'next/link';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { AdminCatalogPanel } from '@/components/admin-catalog-panel';

export const metadata = { title: 'مدیریت فروشگاه', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <>
    <StoreHeader />
    <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
      <div className="eyebrow">مدیریت عبدی الکتریک</div>
      <h1 className="mb-8 mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">پنل مدیریت فروشگاه</h1>
      <div className="mb-6 flex flex-wrap gap-3"><Link href="/admin/orders" className="outline-button">مدیریت سفارش‌ها</Link></div>
      <AdminCatalogPanel />
    </main>
    <StoreFooter />
  </>;
}
