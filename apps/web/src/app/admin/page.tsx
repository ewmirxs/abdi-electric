import Link from 'next/link';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';

export const metadata = { title: 'مدیریت فروشگاه', robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[55vh] py-16">
        <div className="eyebrow">مدیریت عبدی الکتریک</div>
        <h1 className="mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">
          پنل مدیریت فروشگاه
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-8 text-[#5b6878]">
          پنل مدیریت در حال اتصال به APIهای مدیریتی احراز هویت‌شده است. تا زمان
          تکمیل کنترل دسترسی نقش‌ها، مجوزها و ثبت رویدادهای مدیریتی، دسترسی
          مدیریتی فعال نخواهد شد.
        </p>
        <div className="mt-10 max-w-2xl border border-[#e2e8f0] bg-white p-6">
          <div className="text-sm font-semibold text-[#0b1b2b]">
            فضای مدیریتی محافظت‌شده
          </div>
          <p className="mt-3 text-sm leading-7 text-[#5b6878]">
            در حال حاضر هیچ عملیات مدیریتی بدون مجوزدهی سمت سرور در دسترس نیست.
          </p>
          <Link href="/" className="outline-button mt-6">
            بازگشت به فروشگاه
          </Link>
        </div>
      </main>
      <StoreFooter />
    </>
  );
}
