'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ShoppingCart } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { cartApi, getErrorMessage } from '@/lib/store-api';

export function AddToCartButton({ variantId, quantity = 1, className = '', label = 'افزودن به سبد خرید' }: {
  variantId: string; quantity?: number; className?: string; label?: string;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  if (!isLoading && !isAuthenticated) {
    return <div className={className}><Link href="/account" className="solid-button w-full justify-center"><ShoppingCart size={16} />برای خرید وارد شوید</Link></div>;
  }
  async function add() {
    setBusy(true); setMessage(''); setError('');
    try {
      const cart = await cartApi.addItem(variantId, Math.min(99, Math.max(1, Math.trunc(quantity))));
      setMessage(`به سبد اضافه شد؛ ${cart.itemCount} قلم در سبد خرید.`);
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  return <div className={className}>
    <button type="button" onClick={add} disabled={busy || isLoading || !variantId} className="solid-button w-full justify-center disabled:opacity-50"><ShoppingCart size={16} />{busy ? 'در حال افزودن…' : label}</button>
    {message && <p role="status" className="mt-3 flex items-center gap-2 text-xs text-[#205b33]"><CheckCircle2 size={15} />{message} <Link href="/cart" className="underline">مشاهده سبد</Link></p>}
    {error && <p role="alert" className="mt-3 text-xs text-[#a12a2a]">{error}</p>}
  </div>;
}
