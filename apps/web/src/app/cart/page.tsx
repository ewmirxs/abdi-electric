import Link from 'next/link';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';

export const metadata = { title: 'سبد خرید', robots: { index: false, follow: false } };

export default function CartPage() {
  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[50vh] py-20">
        <div className="eyebrow">سبد خرید</div>
        <h1 className="mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">
          سبد خرید شما
        </h1>
        <p className="mt-5 max-w-lg text-sm leading-8 text-[#5b6878]">
          سبد خرید و فرایند ثبت سفارش هنوز فعال نیستند. این بخش پس از تکمیل
          مدیریت سبد خرید سمت سرور، رزرو موجودی و اتصال درگاه پرداخت معتبر
          راه‌اندازی خواهد شد.
        </p>
        <Link href="/products" className="solid-button mt-8">
          مشاهده محصولات
        </Link>
      </main>
      <StoreFooter />
    </>
  );
}
