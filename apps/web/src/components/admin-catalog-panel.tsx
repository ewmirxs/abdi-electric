'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Boxes, CheckCircle2, PackagePlus, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { adminApi, getErrorMessage, type AdminBrand, type AdminCategory, type AdminProduct } from '@/lib/store-api';
import { formatStoreMoney } from '@/lib/money';

const fieldClass = 'mt-1 w-full border border-[#dbe3ec] bg-white px-3 py-2.5 text-sm text-[#0b1b2b]';
const emptyForm = {
  name: '', slug: '', description: '', brandId: '', categoryId: '', sku: '',
  variantTitle: 'استاندارد', price: '', weightGrams: '', currency: 'IRT', quantity: '',
  imageUrl: '', imageAlt: '',
};

export function AdminCatalogPanel() {
  const { status, user } = useAuth();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [items, categoryItems, brandItems] = await Promise.all([adminApi.list(), adminApi.categories(), adminApi.brands()]);
      setProducts(items);
      setCategories(categoryItems);
      setBrands(brandItems);
      setStockDrafts((current) => {
        const next = { ...current };
        for (const product of items) for (const variant of product.variants) {
          if (next[variant.id] === undefined && variant.inventory) next[variant.id] = String(variant.inventory.quantity);
        }
        return next;
      });
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (status === 'authenticated' && user?.roles?.includes('ADMIN')) void load();
    else if (status !== 'loading') setLoading(false);
  }, [status, user, load]);

  function updateField(name: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await adminApi.create({
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim(),
        ...(form.brandId ? { brandId: form.brandId } : {}),
        categoryIds: form.categoryId ? [form.categoryId] : [],
        images: form.imageUrl.trim() ? [{ url: form.imageUrl.trim(), alt: form.imageAlt.trim() || form.name.trim() }] : [],
        variants: [{
          sku: form.sku.trim(),
          title: form.variantTitle.trim() || 'استاندارد',
          attributes: {},
          price: Number(form.price),
          weightGrams: Number(form.weightGrams),
          currency: form.currency.trim().toUpperCase(),
          quantity: Number(form.quantity),
        }],
      });
      setForm(emptyForm);
      setNotice('محصول به‌صورت پیش‌نویس ساخته شد. پس از بررسی می‌توانید آن را منتشر کنید.');
      await load();
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }

  async function changeStatus(product: AdminProduct, publish: boolean) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (publish) await adminApi.publish(product.id);
      else await adminApi.draft(product.id);
      setNotice(publish ? 'محصول منتشر شد.' : 'محصول به پیش‌نویس برگشت.');
      await load();
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }

  async function saveStock(product: AdminProduct, variantId: string, currentQuantity: number) {
    const raw = stockDrafts[variantId] ?? String(currentQuantity);
    const quantity = Number(raw);
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      setError('موجودی باید یک عدد صحیح صفر یا بیشتر باشد.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      await adminApi.setInventory(product.id, variantId, quantity, 'ویرایش موجودی از پنل مدیریت');
      setStockDrafts((current) => ({ ...current, [variantId]: String(quantity) }));
      setNotice('موجودی به‌روزرسانی شد.');
      await load();
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }

  if (status === 'loading') {
    return <div aria-busy="true" className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال بررسی دسترسی مدیر…</div>;
  }
  if (status !== 'authenticated') {
    return <div className="border border-[#e2e8f0] bg-white p-8 text-center">
      <ShieldAlert size={28} className="mx-auto text-[#1d6fe0]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">ورود مدیر لازم است</h2>
      <Link href="/account" className="solid-button mt-5">ورود به حساب</Link>
    </div>;
  }
  if (!user?.roles?.includes('ADMIN')) {
    return <div className="border border-[#f0c2c2] bg-white p-8 text-center">
      <ShieldAlert size={28} className="mx-auto text-[#a12a2a]" />
      <h2 className="mt-4 text-sm font-semibold text-[#0b1b2b]">دسترسی مدیریت ندارید</h2>
      <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-[#5b6878]">برای ساخت حساب مدیر، متغیرهای ADMIN_EMAIL و ADMIN_PASSWORD را در محیط امن سرور تنظیم و فرمان seed را اجرا کنید.</p>
      <Link href="/" className="outline-button mt-5">بازگشت به فروشگاه</Link>
    </div>;
  }

  return <div className="space-y-8">
    {error && <p role="alert" className="border border-[#f0c2c2] bg-[#fdf2f2] p-3 text-xs text-[#a12a2a]">{error}</p>}
    {notice && <p role="status" className="flex items-center gap-2 border border-[#bfe3c9] bg-[#f1faf3] p-3 text-xs text-[#205b33]"><CheckCircle2 size={14} />{notice}</p>}

    <section className="border border-[#e2e8f0] bg-white">
      <header className="flex items-center gap-2 border-b border-[#e2e8f0] px-5 py-4"><PackagePlus size={17} className="text-[#1d6fe0]" /><h2 className="text-sm font-semibold text-[#0b1b2b]">افزودن محصول جدید</h2></header>
      <form onSubmit={createProduct} className="grid gap-4 p-5 md:grid-cols-2">
        <label className="text-xs text-[#5b6878]">نام محصول<input required minLength={2} maxLength={180} value={form.name} onChange={e => updateField('name', e.target.value)} className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">شناسهٔ URL (slug)<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={e => updateField('slug', e.target.value)} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878] md:col-span-2">توضیحات<textarea required minLength={5} maxLength={10000} rows={3} value={form.description} onChange={e => updateField('description', e.target.value)} className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">برند<select value={form.brandId} onChange={e => updateField('brandId', e.target.value)} className={fieldClass}><option value="">بدون برند</option>{brands.map(brand => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label>
        <label className="text-xs text-[#5b6878]">دسته‌بندی<select required value={form.categoryId} onChange={e => updateField('categoryId', e.target.value)} className={fieldClass}><option value="">انتخاب دسته‌بندی</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="text-xs text-[#5b6878]">SKU / کد کالا<input required minLength={2} maxLength={100} value={form.sku} onChange={e => updateField('sku', e.target.value)} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">عنوان گونه<input value={form.variantTitle} onChange={e => updateField('variantTitle', e.target.value)} maxLength={120} className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">قیمت (واحد خرد ارز)<input required type="number" min={0} step={1} value={form.price} onChange={e => updateField('price', e.target.value)} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">وزن خالص (گرم)<input required type="number" min={1} max={1000000} step={1} value={form.weightGrams} onChange={e => updateField('weightGrams', e.target.value)} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">واحد پول<input required pattern="[A-Za-z]{3}" maxLength={3} value={form.currency} onChange={e => updateField('currency', e.target.value.toUpperCase())} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">موجودی اولیه<input required type="number" min={0} max={1000000} step={1} value={form.quantity} onChange={e => updateField('quantity', e.target.value)} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878]">آدرس تصویر (اختیاری)<input type="url" value={form.imageUrl} onChange={e => updateField('imageUrl', e.target.value)} dir="ltr" className={fieldClass} /></label>
        <label className="text-xs text-[#5b6878] md:col-span-2">متن جایگزین تصویر<input value={form.imageAlt} onChange={e => updateField('imageAlt', e.target.value)} maxLength={255} className={fieldClass} /></label>
        <div className="md:col-span-2"><button type="submit" disabled={busy || loading || !categories.length} className="solid-button w-full justify-center disabled:opacity-50">{busy ? 'در حال ذخیره…' : 'ساخت محصول به‌صورت پیش‌نویس'}</button></div>
      </form>
    </section>

    <section>
      <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Boxes size={17} className="text-[#1d6fe0]" /><h2 className="text-sm font-semibold text-[#0b1b2b]">کاتالوگ محصولات</h2><span className="text-[11px] text-[#8a97a8]">({products.length})</span></div><button type="button" disabled={busy} onClick={() => void load()} className="inline-flex items-center gap-2 text-xs text-[#1d6fe0] disabled:opacity-50"><RefreshCw size={13} />به‌روزرسانی</button></div>
      {loading ? <p className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">در حال دریافت محصولات…</p>
        : products.length === 0 ? <p className="border border-[#e2e8f0] bg-white p-8 text-center text-xs text-[#8a97a8]">هنوز محصولی ثبت نشده است.</p>
        : <div className="space-y-4">
          {products.map(product => <article key={product.id} className="border border-[#e2e8f0] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-sm font-semibold text-[#0b1b2b]">{product.name}</h3><p dir="ltr" className="mt-1 text-[11px] text-[#8a97a8]">{product.slug}</p><p className="mt-2 text-[11px] text-[#5b6878]">{product.categories.map(x => x.category.name).join('، ') || 'بدون دسته‌بندی'} · {product.brand?.name || 'بدون برند'}</p></div>
              <span className={product.status === 'PUBLISHED' ? 'bg-[#eaf7ee] px-3 py-1.5 text-[10px] text-[#21643a]' : 'bg-[#f1f3f6] px-3 py-1.5 text-[10px] text-[#5b6878]'}>{product.status === 'PUBLISHED' ? 'منتشرشده' : 'پیش‌نویس'}</span>
            </div>
            <div className="mt-4 space-y-3 border-t border-[#edf0f4] pt-4">
              {product.variants.map(variant => <div key={variant.id} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <div><p className="text-xs font-medium text-[#0b1b2b]">{variant.title}</p><p dir="ltr" className="mt-1 text-[10px] text-[#8a97a8]">{variant.sku} · {formatStoreMoney(variant.price, variant.currency)} · وزن {variant.weightGrams.toLocaleString('fa-IR')} گرم</p><p className="mt-1 text-[10px] text-[#5b6878]">موجودی: {variant.inventory?.quantity ?? '—'} · رزروشده: {variant.inventory?.reserved ?? '—'} · قابل فروش: {variant.inventory ? Math.max(variant.inventory.quantity - variant.inventory.reserved, 0) : '—'}</p></div>
                {variant.inventory && <div className="flex items-center gap-2"><input aria-label="موجودی جدید" type="number" min={variant.inventory.reserved} max={1000000} value={stockDrafts[variant.id] ?? String(variant.inventory.quantity)} onChange={e => setStockDrafts(current => ({ ...current, [variant.id]: e.target.value }))} className="w-24 border border-[#dbe3ec] px-2 py-2 text-xs" /><button type="button" disabled={busy} onClick={() => void saveStock(product, variant.id, variant.inventory!.quantity)} className="border border-[#dbe3ec] px-3 py-2 text-[10px] text-[#1d6fe0] disabled:opacity-50">ثبت موجودی</button></div>}
              </div>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#edf0f4] pt-4">
              {product.status === 'PUBLISHED'
                ? <button type="button" disabled={busy} onClick={() => void changeStatus(product, false)} className="border border-[#dbe3ec] px-4 py-2.5 text-xs text-[#5b6878] disabled:opacity-50">بازگرداندن به پیش‌نویس</button>
                : <button type="button" disabled={busy || !product.variants.some(v => v.isActive && v.inventory)} onClick={() => void changeStatus(product, true)} className="solid-button disabled:opacity-50">انتشار محصول</button>}
            </div>
          </article>)}
        </div>}
    </section>
  </div>;
}
