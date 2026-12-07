'use client';

import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, LogOut, UserRound } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { getErrorMessage } from '@/lib/store-api';
import { AddressBook } from '@/components/address-book';

type Mode = 'login' | 'register';
export function AccountPanel() {
  const { status, user, login, register, logout } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const emailId = useId();
  const passwordId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('ایمیل معتبر وارد کنید.');
      return;
    }
    if (mode === 'register' && password.length < 12) {
      setError('رمز عبور برای ثبت‌نام باید حداقل ۱۲ کاراکتر باشد.');
      return;
    }
    if (mode === 'login' && password.length < 1) {
      setError('رمز عبور را وارد کنید.');
      return;
    }
    if (mode === 'register') {
      if (!firstName.trim() || !lastName.trim()) {
        setError('نام و نام خانوادگی را وارد کنید.');
        return;
      }
      if (password !== confirmPassword) {
        setError('تکرار رمز عبور با رمز عبور یکسان نیست.');
        return;
      }
    }
    setBusy(true);
    try {
      const profile = mode === 'login'
        ? await login({ email: email.trim(), password })
        : await register({ email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim() });
      setNotice(`خوش آمدید${profile.firstName ? `، ${profile.firstName}` : ''}.`);
      setPassword('');
      setConfirmPassword('');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    setError('');
    try { await logout(); setNotice('از حساب خود خارج شدید.'); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  if (status === 'loading') {
    return <section dir="rtl" aria-busy="true" className="mx-auto max-w-lg border border-[#e2e8f0] bg-white p-8">
      <div className="h-5 w-36 animate-pulse bg-[#eef1f5]" />
      <p className="mt-6 text-xs text-[#5b6878]">در حال بررسی نشست شما…</p>
    </section>;
  }

  if (status === 'authenticated' && user) {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
    return <section dir="rtl" className="mx-auto max-w-lg border border-[#e2e8f0] bg-white">
      <header className="flex items-center gap-3 bg-[#0b1b2b] px-6 py-5 text-white">
        <UserRound size={20} />
        <div><h2 className="text-sm font-semibold">حساب کاربری</h2><p className="mt-1 text-xs text-white/65">{name || 'کاربر ABDI ELECTRIC'}</p></div>
      </header>
      <div className="space-y-5 p-6">
        {notice && <p role="status" className="border border-[#bfe3c9] bg-[#f1faf3] p-3 text-xs text-[#205b33]">{notice}</p>}
        {error && <p role="alert" className="border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
        <dl className="space-y-4 text-sm">
          <div><dt className="text-xs text-[#8a97a8]">ایمیل</dt><dd dir="ltr" className="mt-1 text-right text-[#0b1b2b]">{user.email}</dd></div>
          <div><dt className="text-xs text-[#8a97a8]">نام</dt><dd className="mt-1 text-[#0b1b2b]">{name || 'ثبت نشده'}</dd></div>
          {user.phone && <div><dt className="text-xs text-[#8a97a8]">تلفن</dt><dd className="mt-1 text-[#0b1b2b]">{user.phone}</dd></div>}
          {user.roles?.length ? <div><dt className="text-xs text-[#8a97a8]">نقش‌ها</dt><dd className="mt-1 text-[#0b1b2b]">{user.roles.join('، ')}</dd></div> : null}
        </dl>
        <AddressBook />
        <div className="flex flex-wrap gap-3 border-t border-[#e2e8f0] pt-5">
          <Link href="/cart" className="solid-button">مشاهده سبد خرید</Link>
          <Link href="/account/orders" className="outline-button">سفارش‌های من</Link>
          <Link href="/wishlist" className="outline-button">علاقه‌مندی‌ها</Link>
          <Link href="/products" className="outline-button">ادامه خرید</Link>
          <button onClick={signOut} disabled={busy} className="inline-flex items-center gap-2 border border-[#f0c2c2] px-4 py-3 text-xs text-[#a12a2a] disabled:opacity-50"><LogOut size={15} />{busy ? 'در حال خروج…' : 'خروج'}</button>
        </div>
      </div>
    </section>;
  }

  return <section dir="rtl" className="mx-auto max-w-lg border border-[#e2e8f0] bg-white">
    <header className="bg-[#0b1b2b] px-6 py-5 text-white">
      <h2 className="text-sm font-semibold">{mode === 'login' ? 'ورود به حساب کاربری' : 'ساخت حساب جدید'}</h2>
      <p className="mt-2 text-xs leading-6 text-white/65">برای مدیریت سبد خرید وارد حساب خود شوید.</p>
    </header>
    <div className="flex border-b border-[#e2e8f0]">
      <button type="button" onClick={() => { setMode('login'); setError(''); }} className={`flex-1 px-4 py-3 text-xs ${mode === 'login' ? 'text-[#1d6fe0]' : 'bg-[#f5f7fa] text-[#5b6878]'}`}>ورود</button>
      <button type="button" onClick={() => { setMode('register'); setError(''); }} className={`flex-1 px-4 py-3 text-xs ${mode === 'register' ? 'text-[#1d6fe0]' : 'bg-[#f5f7fa] text-[#5b6878]'}`}>ثبت‌نام</button>
    </div>
    <form onSubmit={submit} className="space-y-5 p-6" noValidate>
      {error && <p role="alert" className="flex gap-2 border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs leading-6 text-[#a12a2a]"><AlertCircle size={16} className="shrink-0" />{error}</p>}
      {notice && <p role="status" className="flex gap-2 border border-[#bfe3c9] bg-[#f1faf3] p-3 text-xs text-[#205b33]"><CheckCircle2 size={16} />{notice}</p>}
      {mode === 'register' && <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs text-[#0b1b2b]">نام<input value={firstName} onChange={e => setFirstName(e.target.value)} autoComplete="given-name" className="mt-2 w-full border border-[#dbe3ec] px-3 py-3 text-sm" /></label>
        <label className="text-xs text-[#0b1b2b]">نام خانوادگی<input value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" className="mt-2 w-full border border-[#dbe3ec] px-3 py-3 text-sm" /></label>
      </div>}
      <label htmlFor={emailId} className="block text-xs text-[#0b1b2b]">ایمیل<input id={emailId} type="email" dir="ltr" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-2 w-full border border-[#dbe3ec] px-3 py-3 text-sm" /></label>
      <label htmlFor={passwordId} className="block text-xs text-[#0b1b2b]">رمز عبور<input id={passwordId} type="password" dir="ltr" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className="mt-2 w-full border border-[#dbe3ec] px-3 py-3 text-sm" /></label>
      {mode === 'register' && <label className="block text-xs text-[#0b1b2b]">تکرار رمز عبور<input type="password" dir="ltr" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="mt-2 w-full border border-[#dbe3ec] px-3 py-3 text-sm" /></label>}
      <button type="submit" disabled={busy} className="solid-button w-full justify-center disabled:opacity-50">{busy ? 'لطفاً صبر کنید…' : mode === 'login' ? 'ورود' : 'ساخت حساب'}</button>
      {mode === 'register' && <p className="text-center text-[11px] leading-6 text-[#8a97a8]">رمز عبور باید حداقل ۱۲ کاراکتر باشد.</p>}
    </form>
  </section>;
}
