'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, MapPin, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { addressApi, getErrorMessage, type AddressInput, type CustomerAddress } from '@/lib/store-api';

const emptyForm: AddressInput = {
  label: '', recipient: '', line1: '', line2: '', city: '',
  region: '', postalCode: '', countryCode: 'IR', phone: '',
};

export function AddressBook() {
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [form, setForm] = useState<AddressInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await addressApi.list(signal);
      if (!signal?.aborted) setAddresses(result);
    } catch (e) {
      if (!signal?.aborted) setError(getErrorMessage(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function field(name: Exclude<keyof AddressInput, 'isDefault'>, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function startEdit(address: CustomerAddress) {
    setEditingId(address.id);
    setForm({
      label: address.label ?? '',
      recipient: address.recipient,
      line1: address.line1,
      line2: address.line2 ?? '',
      city: address.city,
      region: address.region ?? '',
      postalCode: address.postalCode,
      countryCode: address.countryCode,
      phone: address.phone ?? '',
      isDefault: address.isDefault,
    });
    setError('');
    setNotice('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      if (editingId) {
        await addressApi.update(editingId, form);
        setNotice('نشانی با موفقیت ویرایش شد.');
      } else {
        await addressApi.create({ ...form, isDefault: addresses.length === 0 });
        setNotice('نشانی با موفقیت ذخیره شد.');
      }
      cancelEdit();
      await load();
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  async function makeDefault(address: CustomerAddress) {
    setBusy(true); setError(''); setNotice('');
    try {
      await addressApi.update(address.id, { isDefault: true });
      setNotice('نشانی پیش‌فرض تغییر کرد.');
      await load();
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  async function remove(address: CustomerAddress) {
    setBusy(true); setError(''); setNotice('');
    try {
      await addressApi.remove(address.id);
      if (editingId === address.id) cancelEdit();
      setNotice('نشانی حذف شد.');
      await load();
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  return <section className="border-t border-[#e2e8f0] pt-5">
    <div className="flex items-center gap-2"><MapPin size={17} className="text-[#1d6fe0]" /><h3 className="text-sm font-semibold text-[#0b1b2b]">نشانی‌های من</h3></div>
    {error && <p role="alert" className="mt-4 border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
    {notice && <p role="status" className="mt-4 flex items-center gap-2 border border-[#bfe3c9] bg-[#f1faf3] p-3 text-xs text-[#205b33]"><CheckCircle2 size={14} />{notice}</p>}
    {loading ? <p className="mt-4 text-xs text-[#8a97a8]">در حال بارگذاری نشانی‌ها…</p> : addresses.length === 0
      ? <p className="mt-4 text-xs text-[#8a97a8]">هنوز نشانی‌ای ثبت نکرده‌اید.</p>
      : <ul className="mt-4 space-y-3">
        {addresses.map((address) => <li key={address.id} className="border border-[#e2e8f0] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#0b1b2b]">{address.label || 'نشانی'}</span>
                {address.isDefault && <span className="inline-flex items-center gap-1 bg-[#eef5ff] px-2 py-1 text-[10px] text-[#1d6fe0]"><Star size={11} />پیش‌فرض</span>}
              </div>
              <p className="mt-2 text-xs leading-6 text-[#5b6878]">{address.recipient} · {address.phone || 'بدون تلفن'}</p>
              <p className="text-xs leading-6 text-[#5b6878]">{address.line1 + (address.line2 ? '، ' + address.line2 : '')}</p>
              <p className="text-xs leading-6 text-[#5b6878]">{[address.city, address.region, address.postalCode, address.countryCode].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" disabled={busy} onClick={() => startEdit(address)} aria-label="ویرایش نشانی" title="ویرایش نشانی" className="grid h-8 w-8 place-items-center text-[#1d6fe0] disabled:opacity-40"><Pencil size={14} /></button>
              {!address.isDefault && <button type="button" disabled={busy} onClick={() => void makeDefault(address)} aria-label="تنظیم به‌عنوان نشانی پیش‌فرض" title="نشانی پیش‌فرض" className="grid h-8 w-8 place-items-center text-[#1d6fe0] disabled:opacity-40"><Star size={15} /></button>}
              <button type="button" disabled={busy} onClick={() => void remove(address)} aria-label="حذف نشانی" className="grid h-8 w-8 place-items-center text-[#a12a2a] disabled:opacity-40"><Trash2 size={15} /></button>
            </div>
          </div>
        </li>)}
      </ul>}
    <form onSubmit={submit} className="mt-5 space-y-3 border border-[#e2e8f0] bg-[#f8fafc] p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-xs font-semibold text-[#0b1b2b]">{editingId ? <Pencil size={14} /> : <Plus size={14} />}{editingId ? 'ویرایش نشانی' : 'افزودن نشانی جدید'}</h4>
        {editingId && <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-1 text-[11px] text-[#5b6878]"><X size={13} />انصراف</button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] text-[#5b6878]">عنوان نشانی<input value={form.label ?? ''} onChange={e => field('label', e.target.value)} placeholder="خانه، محل کار…" maxLength={40} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878]">نام گیرنده<input required value={form.recipient} onChange={e => field('recipient', e.target.value)} maxLength={120} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878] sm:col-span-2">نشانی اصلی<input required value={form.line1} onChange={e => field('line1', e.target.value)} maxLength={255} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878] sm:col-span-2">جزئیات تکمیلی<input value={form.line2 ?? ''} onChange={e => field('line2', e.target.value)} maxLength={255} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878]">شهر<input required value={form.city} onChange={e => field('city', e.target.value)} maxLength={80} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878]">استان / منطقه<input value={form.region ?? ''} onChange={e => field('region', e.target.value)} maxLength={80} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878]">کد پستی<input required dir="ltr" value={form.postalCode} onChange={e => field('postalCode', e.target.value)} minLength={3} maxLength={20} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878]">کد کشور (دو حرف)<input required dir="ltr" value={form.countryCode ?? ''} onChange={e => field('countryCode', e.target.value.toUpperCase())} minLength={2} maxLength={2} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
        <label className="text-[11px] text-[#5b6878] sm:col-span-2">شماره تماس<input dir="ltr" value={form.phone ?? ''} onChange={e => field('phone', e.target.value)} maxLength={30} className="mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm" /></label>
      </div>
      <button type="submit" disabled={busy} className="solid-button w-full justify-center disabled:opacity-50">{busy ? 'در حال ذخیره…' : editingId ? 'ذخیره تغییرات' : 'ذخیره نشانی'}</button>
      <p className="text-[10px] leading-5 text-[#8a97a8]">نشانی‌هایی که به سفارش ثبت‌شده متصل شوند، برای حفظ سوابق سفارش قابل ویرایش یا حذف نخواهند بود.</p>
    </form>
  </section>;
}
