import type { Money } from './index';

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function assertMinorUnits(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${field} must be a non-negative safe integer in minor currency units`);
  }
}

function toSafeMoney(value: bigint, field: string): number {
  if (value < 0n || value > MAX_SAFE_BIGINT) {
    throw new RangeError(`${field} exceeds the safe integer range`);
  }
  return Number(value);
}

export function multiplyMoney(unitAmount: number, quantity: number): number {
  assertMinorUnits(unitAmount, 'unitAmount');
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError('quantity must be a positive safe integer');
  }
  return toSafeMoney(BigInt(unitAmount) * BigInt(quantity), 'money total');
}

export function calculatePercentageDiscount(subtotal: number, percentageBasisPoints: number): number {
  assertMinorUnits(subtotal, 'subtotal');
  if (!Number.isSafeInteger(percentageBasisPoints) || percentageBasisPoints < 0 || percentageBasisPoints > 10000) {
    throw new RangeError('percentageBasisPoints must be between 0 and 10000');
  }
  return toSafeMoney((BigInt(subtotal) * BigInt(percentageBasisPoints)) / 10000n, 'discount total');
}

export function calculateOrderTotal(input: { subtotal: number; discount: number; shipping: number; tax: number }): number {
  for (const [key, value] of Object.entries(input)) assertMinorUnits(value, key);
  if (input.discount > input.subtotal) throw new RangeError('discount cannot exceed subtotal');
  const total = BigInt(input.subtotal) - BigInt(input.discount) + BigInt(input.shipping) + BigInt(input.tax);
  return toSafeMoney(total, 'order total');
}

export function availableInventory(quantity: number, reserved: number): number {
  if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(reserved) || quantity < 0 || reserved < 0 || reserved > quantity) {
    throw new RangeError('invalid inventory state');
  }
  return quantity - reserved;
}

export function formatMoney(money: Money, locale: string): string {
  assertMinorUnits(money.amount, 'amount');
  try {
    const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency });
    const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
    return formatter.format(money.amount / (10 ** fractionDigits));
  } catch {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(money.amount / 100)} ${money.currency}`;
  }
}
