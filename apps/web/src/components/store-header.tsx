import Link from 'next/link';
import { Heart, Search, ShoppingBag, UserRound } from 'lucide-react';

export function StoreHeader() {
  return (
    <>
      <div className="bg-[#0b1b2b] px-4 py-[10px] text-center text-[10px] tracking-wide text-white/85">
        تجهیزات برق، روشنایی و خانه هوشمند
      </div>
      <header
        dir="rtl"
        className="shell flex h-[82px] items-center justify-between border-b border-[#e2e8f0]"
      >
        <nav aria-label="ناوبری اصلی" className="desktop-nav flex items-center gap-8">
          <Link className="nav-link" href="/#categories">دسته‌بندی‌ها</Link>
          <Link className="nav-link" href="/#featured">محصولات منتخب</Link>
          <Link className="nav-link" href="/#smart-home">خانه هوشمند</Link>
        </nav>
        <Link
          href="/"
          aria-label="ABDI ELECTRIC - صفحه اصلی"
          className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xl font-bold tracking-[.12em] text-[#0b1b2b] md:text-2xl"
          dir="ltr"
        >
          ABDI <span className="text-[#1d6fe0]">ELECTRIC</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link aria-label="جست‌وجوی محصولات" href="/products" className="text-[#454a43]">
            <Search size={18} strokeWidth={1.5} />
          </Link>
          <Link aria-label="علاقه‌مندی‌ها" href="/wishlist" className="text-[#454a43]">\n            <Heart size={18} strokeWidth={1.5} />\n          </Link>\n          <Link aria-label="حساب کاربری" href="/account" className="text-[#454a43]">
            <UserRound size={18} strokeWidth={1.5} />
          </Link>
          <Link aria-label="سبد خرید" href="/cart" className="text-[#454a43]">
            <ShoppingBag size={18} strokeWidth={1.5} />
          </Link>
        </div>
      </header>
    </>
  );
}
