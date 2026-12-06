import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { CheckoutView } from '@/components/checkout-view';

export const metadata = { title: 'تسویه حساب', robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return <>
    <StoreHeader />
    <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
      <div className="eyebrow">خرید امن از عبدی الکتریک</div>
      <h1 className="mb-8 mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">تسویه حساب</h1>
      <CheckoutView />
    </main>
    <StoreFooter />
  </>;
}
