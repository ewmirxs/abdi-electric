import { StoreHeader } from '@/components/store-header';
import { StoreFooter } from '@/components/store-footer';
import { AccountPanel } from '@/components/account-panel';

export const metadata = { title: 'حساب کاربری', robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <>
      <StoreHeader />
      <main lang="fa" dir="rtl" className="shell min-h-[50vh] py-16">
        <div className="eyebrow">حساب کاربری عبدی الکتریک</div>
        <h1 className="mt-4 mb-8 text-3xl font-semibold text-[#0b1b2b] md:text-4xl">
          ورود و ثبت‌نام
        </h1>
        <AccountPanel />
        <p className="mx-auto mt-6 max-w-lg text-center text-[11px] leading-6 text-[#8a97a8]">
          بازیابی رمز عبور و تأیید ایمیل هنوز در دسترس نیست.
        </p>
      </main>
      <StoreFooter />
    </>
  );
}
