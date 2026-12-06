import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { CartView } from '@/components/cart-view';

export const metadata = { title: 'سبد خرید', robots: { index: false, follow: false } };

export default function CartPage() {
  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[50vh] py-16">
        <div className="eyebrow mb-4">ABDI ELECTRIC</div>
        <h1 className="mb-8 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">
          سبد خرید شما
        </h1>
        <CartView />
      </main>
      <StoreFooter />
    </>
  );
}
