import Link from 'next/link';
import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';

export const metadata = { title: 'حساب کاربری', robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[50vh] py-20">
        <div className="eyebrow">حساب کاربری عبدی الکتریک</div>
        <h1 className="mt-4 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">
          ورود و ثبت‌نام
        </h1>
        <p className="mt-5 max-w-lg text-sm leading-8 text-[#5b6878]">
          زیرساخت ثبت‌نام، ورود، تمدید نشست و دریافت اطلاعات حساب در API وجود دارد؛
          اما رابط کاربری هنوز به این سرویس‌ها متصل نشده است. بازیابی رمز عبور و
          تأیید ایمیل نیز هنوز پیاده‌سازی نشده‌اند.
        </p>
        <Link href="/" className="outline-button mt-8">
          بازگشت به صفحه اصلی
        </Link>
      </main>
      <StoreFooter />
    </>
  );
}
