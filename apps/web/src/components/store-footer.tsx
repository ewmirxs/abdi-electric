import Link from 'next/link';

export function StoreFooter() {
  return (
    <footer dir="rtl" className="mt-24 bg-[#0b1b2b] text-[#f5f7fa]">
      <div className="shell grid grid-cols-1 gap-12 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <div dir="ltr" className="text-2xl font-bold tracking-[.12em]">
            ABDI <span className="text-[#5b9cff]">ELECTRIC</span>
          </div>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/65">
            فروشگاه تخصصی تجهیزات برق، روشنایی، خانه هوشمند، سیستم‌های حفاظتی و
            تجهیزات صنعتی.
          </p>
        </div>
        <div>
          <div className="mb-5 text-xs font-semibold text-[#8ebaff]">دسترسی سریع</div>
          <div className="flex flex-col gap-3 text-sm text-white/80">
            <Link href="/products">همه محصولات</Link>
            <Link href="/#categories">دسته‌بندی‌ها</Link>
            <Link href="/#smart-home">خانه هوشمند</Link>
          </div>
        </div>
        <div>
          <div className="mb-5 text-xs font-semibold text-[#8ebaff]">حساب کاربری</div>
          <div className="flex flex-col gap-3 text-sm text-white/80">
            <Link href="/account">حساب کاربری</Link>
            <Link href="/cart">سبد خرید</Link>
            <Link href="/admin">مدیریت فروشگاه</Link>
          </div>
        </div>
      </div>
      <div className="shell flex justify-between border-t border-white/15 py-6 text-[10px] text-white/55">
        <span>© {new Date().getFullYear()} ABDI ELECTRIC</span>
        <span>تجهیزات برق و هوشمندسازی</span>
      </div>
    </footer>
  );
}
