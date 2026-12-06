export type StoreLocale = 'en' | 'fa';
export const localeConfig: Record<StoreLocale, { direction: 'ltr' | 'rtl'; label: string }> = {
  en: { direction: 'ltr', label: 'English' },
  fa: { direction: 'rtl', label: 'فارسی' },
};
export function formatLocalizedMoney(amountMinor: number, currency: string, locale: StoreLocale): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) throw new RangeError('Amount must be a non-negative integer in minor units');
  return new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US', { style: 'currency', currency }).format(amountMinor / 100);
}
export function localeDirection(locale: StoreLocale): 'ltr' | 'rtl' { return localeConfig[locale].direction; }
