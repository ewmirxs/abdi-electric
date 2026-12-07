import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { OrderDetailView } from '@/components/order-detail-view';

export const metadata = { title: 'جزئیات سفارش', robots: { index: false, follow: false } };

export default async function CustomerOrderDetailPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  return <>
    <StoreHeader />
    <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
      <div className="eyebrow">حساب کاربری عبدی الکتریک</div>
      <h1 className="mb-8 mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">جزئیات سفارش {number}</h1>
      <OrderDetailView />
    </main>
    <StoreFooter />
  </>;
}
