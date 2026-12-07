export function currencyFractionDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency })
      .resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    // IRT is a widely used local Toman code, but it is not an ISO-4217 currency.
    // Preserve the existing two-decimal minor-unit convention until the store
    // formally chooses between IRR (Rial) and IRT (Toman) as its accounting unit.
    return 2;
  }
}

export function majorCurrencyAmount(amountMinor: number, currency: string): number {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new RangeError('Amount must be a non-negative safe integer in minor units');
  }
  return amountMinor / (10 ** currencyFractionDigits(currency));
}

export function formatStoreMoney(amountMinor: number, currency: string, locale = 'fa-IR'): string {
  const amount = majorCurrencyAmount(amountMinor, currency);
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  } catch {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount)} ${currency}`;
  }
}

export function formatMoneyDecimal(amountMinor: number, currency: string): string {
  return majorCurrencyAmount(amountMinor, currency).toFixed(currencyFractionDigits(currency));
}

export function isIntlCurrencyCode(currency: string): boolean {
  try {
    new Intl.NumberFormat('en-US', { style: 'currency', currency });
    return true;
  } catch {
    return false;
  }
}
