import { formatStoreMoney } from '@/lib/money';

export type StoreLocale = 'en' | 'fa';
export const localeConfig: Record<StoreLocale, { direction: 'ltr' | 'rtl'; label: string }> = {
  en: { direction: 'ltr', label: 'English' },
  fa: { direction: 'rtl', label: 'فارسی' },
};
export function formatLocalizedMoney(amountMinor: number, currency: string, locale: StoreLocale): string {
  return formatStoreMoney(amountMinor, currency, locale === 'fa' ? 'fa-IR' : 'en-US');
}
export function localeDirection(locale: StoreLocale): 'ltr' | 'rtl' { return localeConfig[locale].direction; }
