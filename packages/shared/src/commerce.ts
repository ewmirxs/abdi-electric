import type { Money } from './index';

function assertMinorUnits(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`${field} must be a non-negative safe integer in minor currency units`);
}

export function multiplyMoney(unitAmount: number, quantity: number): number {
  assertMinorUnits(unitAmount, 'unitAmount');
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new RangeError('quantity must be a positive safe integer');
  const total = unitAmount * quantity;
  if (!Number.isSafeInteger(total)) throw new RangeError('money total exceeds safe integer range');
  return total;
}

export function calculatePercentageDiscount(subtotal: number, percentageBasisPoints: number): number {
  assertMinorUnits(subtotal, 'subtotal');
  if (!Number.isSafeInteger(percentageBasisPoints) || percentageBasisPoints < 0 || percentageBasisPoints > 10000) throw new RangeError('percentageBasisPoints must be between 0 and 10000');
  return Math.floor((subtotal * percentageBasisPoints) / 10000);
}

export function calculateOrderTotal(input: { subtotal: number; discount: number; shipping: number; tax: number }): number {
  for (const [key, value] of Object.entries(input)) assertMinorUnits(value, key);
  if (input.discount > input.subtotal) throw new RangeError('discount cannot exceed subtotal');
  const total = input.subtotal - input.discount + input.shipping + input.tax;
  if (!Number.isSafeInteger(total)) throw new RangeError('order total exceeds safe integer range');
  return total;
}

export function availableInventory(quantity: number, reserved: number): number {
  if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(reserved) || quantity < 0 || reserved < 0 || reserved > quantity) throw new RangeError('invalid inventory state');
  return quantity - reserved;
}

export function formatMoney(money: Money, locale: string): string {
  assertMinorUnits(money.amount, 'amount');
  return new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency }).format(money.amount / 100);
}
