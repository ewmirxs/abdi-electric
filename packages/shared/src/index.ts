export type CurrencyCode = string;
export type Money = Readonly<{ amount: number; currency: CurrencyCode }>;
export type Pagination = Readonly<{ page: number; limit: number; total: number; pages: number }>;
export type ApiError = Readonly<{ statusCode: number; message: string | string[]; error: string }>;
export type Locale = 'en' | 'fa';
export type OrderState = 'PENDING' | 'PAYMENT_PENDING' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
export { availableInventory, calculateOrderTotal, calculatePercentageDiscount, formatMoney, multiplyMoney } from './commerce';
