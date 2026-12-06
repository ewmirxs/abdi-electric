'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { getErrorMessage, wishlistApi } from '@/lib/store-api';

export function WishlistButton({ productId, className = '' }: { productId: string; className?: string }) {
  const { status } = useAuth();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (status !== 'authenticated') {
      setSaved(false);
      setChecking(false);
      return;
    }
    setChecking(true);
    const controller = new AbortController();
    void wishlistApi.list(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setSaved(items.some((item) => item.productId === productId));
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(getErrorMessage(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => controller.abort();
  }, [status, productId]);

  async function toggle() {
    if (status !== 'authenticated' || busy) return;
    setBusy(true); setError('');
    try {
      if (saved) await wishlistApi.remove(productId);
      else await wishlistApi.add(productId);
      setSaved(!saved);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally { setBusy(false); }
  }

  if (status !== 'authenticated') {
    return <div className={className}>
      <Link href="/account" className="inline-flex items-center gap-2 border border-[#dbe3ec] px-4 py-3 text-xs text-[#5b6878] hover:border-[#1d6fe0] hover:text-[#1d6fe0]">
        <Heart size={16} />برای ذخیره وارد حساب شوید
      </Link>
    </div>;
  }

  return <div className={className}>
    <button type="button" onClick={() => void toggle()} disabled={busy || checking}
      aria-pressed={saved} className="inline-flex items-center gap-2 border border-[#dbe3ec] px-4 py-3 text-xs text-[#5b6878] transition-colors hover:border-[#1d6fe0] hover:text-[#1d6fe0] disabled:opacity-50">
      <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
      {checking ? 'در حال بررسی…' : busy ? 'در حال ذخیره…' : saved ? 'ذخیره‌شده در علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
    </button>
    {error && <p role="alert" className="mt-2 text-[11px] text-[#a12a2a]">{error}</p>}
  </div>;
}
