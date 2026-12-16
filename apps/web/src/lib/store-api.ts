export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export type AuthUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone?: string | null;
  status?: string;
  roles?: string[];
};
export type AuthTokens = { accessToken: string; expiresIn: number };
export type AuthResponse = AuthTokens & { user: AuthUser };
export type LoginInput = { email: string; password: string };
export type RegisterInput = LoginInput & { firstName: string; lastName: string };


export type CustomerAddress = {
  id: string;
  label: string | null;
  recipient: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string;
  countryCode: string;
  phone: string | null;
  isDefault: boolean;
};
export type AddressInput = {
  label?: string;
  recipient: string;
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode: string;
  countryCode: string;
  phone?: string;
  isDefault?: boolean;
};
export type AddressUpdate = Partial<AddressInput>;

export type CartVariant = {
  id: string;
  sku: string;
  title: string;
  isActive: boolean;
  inventory: { available: number } | null;
  product: {
    id: string;
    name: string;
    slug: string;
    brand: { name: string } | null;
    image: { url: string; alt: string } | null;
  };
};
export type CartItem = {
  id: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
  currency: string;
  lineTotal: number;
  variant: CartVariant;
};
export type Cart = {
  id: string;
  items: CartItem[];
  itemCount: number;
  subtotalByCurrency: Record<string, number>;
  updatedAt: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
export const isApiError = (error: unknown): error is ApiError =>
  error instanceof ApiError;

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'نشست شما منقضی شده است. دوباره وارد شوید.';
    if (error.status === 403) return 'شما به این بخش دسترسی ندارید.';
    if (error.status === 404) return 'مورد درخواستی پیدا نشد.';
    if (error.status === 429) return 'تعداد درخواست‌ها زیاد است. کمی بعد تلاش کنید.';
    if (error.status >= 500) return 'خطای سرور. لطفاً بعداً دوباره تلاش کنید.';
    return error.message;
  }
  if (error instanceof TypeError) return 'ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.';
  return 'خطای غیرمنتظره رخ داد. دوباره تلاش کنید.';
}

let accessToken: string | null = null;
let expiresAt = 0;
let refreshPromise: Promise<AuthTokens | null> | null = null;
type RefreshListener = (tokens: AuthTokens | null) => void;
const listeners = new Set<RefreshListener>();

export function setAccessToken(token: string | null, expiresIn?: number) {
  accessToken = token;
  expiresAt = token && expiresIn && expiresIn > 0 ? Date.now() + expiresIn * 1000 : 0;
}
export function getAccessToken() { return accessToken; }
export function clearAccessToken() { accessToken = null; expiresAt = 0; }
function tokenNeedsRefresh() {
  return !accessToken || (expiresAt > 0 && Date.now() >= expiresAt - 10_000);
}
export function onSessionRefresh(listener: RefreshListener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function notifyRefresh(tokens: AuthTokens | null) {
  listeners.forEach((listener) => {
    try { listener(tokens); } catch { /* observers cannot break auth */ }
  });
}

export function refreshSession(): Promise<AuthTokens | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) {
        clearAccessToken();
        notifyRefresh(null);
        return null;
      }
      const tokens = await response.json() as AuthTokens;
      if (!tokens?.accessToken || typeof tokens.expiresIn !== 'number') {
        clearAccessToken();
        notifyRefresh(null);
        return null;
      }
      setAccessToken(tokens.accessToken, tokens.expiresIn);
      notifyRefresh(tokens);
      return tokens;
    } catch {
      // A network failure is not proof that the refresh session is invalid.
      // Keep the in-memory token and let the caller surface the connectivity error.
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  retryOnUnauthorized?: boolean;
  signal?: AbortSignal;
};
function apiUrl(path: string) {
  let base = API_BASE_URL;
  let normalizedPath = path;
  while (base.endsWith('/')) base = base.slice(0, -1);
  while (normalizedPath.startsWith('/')) normalizedPath = normalizedPath.slice(1);
  return `${base}/${normalizedPath}`;
}
async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    auth = true,
    retryOnUnauthorized = true,
    signal,
  } = options;

  if (auth && tokenNeedsRefresh()) await refreshSession();

  const headers = new Headers({ Accept: 'application/json' });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (auth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const response = await fetch(apiUrl(path), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
    cache: 'no-store',
    signal,
  });

  if (response.status === 401 && auth && retryOnUnauthorized) {
    const tokens = await refreshSession();
    if (tokens) return apiRequest<T>(path, { ...options, retryOnUnauthorized: false });
  }
  if (!response.ok) {
    let message = `درخواست با خطای ${response.status} ناموفق بود.`;
    let code: string | undefined;
    let details: unknown;
    try {
      const payload = await response.json() as { message?: string | string[]; error?: string; code?: string; details?: unknown };
      if (Array.isArray(payload.message)) message = payload.message.join('، ');
      else if (typeof payload.message === 'string') message = payload.message;
      else if (typeof payload.error === 'string') message = payload.error;
      code = payload.code;
      details = payload.details;
    } catch { /* retain generic error */ }
    throw new ApiError(message, response.status, code, details);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return text ? JSON.parse(text) as T : undefined as T;
}

export const authApi = {
  async register(input: RegisterInput) {
    const result = await apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: input, auth: false });
    setAccessToken(result.accessToken, result.expiresIn);
    return result;
  },
  async login(input: LoginInput) {
    const result = await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: input, auth: false });
    setAccessToken(result.accessToken, result.expiresIn);
    return result;
  },
  me: () => apiRequest<AuthUser>('/auth/me'),
  async logout() {
    try {
      await apiRequest<{ success: boolean }>('/auth/logout', {
        method: 'POST',
        auth: false,
        retryOnUnauthorized: false,
      });
    } finally {
      clearAccessToken();
    }
  },
};

export const CART_MIN_QUANTITY = 1;
export const CART_MAX_QUANTITY = 99;
export const cartApi = {
  get: (signal?: AbortSignal) => apiRequest<Cart>('/cart', { signal }),
  addItem: (variantId: string, quantity: number) =>
    apiRequest<Cart>('/cart/items', { method: 'POST', body: { variantId, quantity } }),
  updateItem: (variantId: string, quantity: number) =>
    apiRequest<Cart>(`/cart/items/${encodeURIComponent(variantId)}`, { method: 'PATCH', body: { quantity } }),
  removeItem: (variantId: string) =>
    apiRequest<Cart>(`/cart/items/${encodeURIComponent(variantId)}`, { method: 'DELETE' }),
  clear: () => apiRequest<Cart>('/cart', { method: 'DELETE' }),
};

export const guestCartApi = {
  get: (signal?: AbortSignal) => apiRequest<Cart>('/cart/guest', { auth: false, signal }),
  addItem: (variantId: string, quantity: number) =>
    apiRequest<Cart>('/cart/guest/items', { method: 'POST', body: { variantId, quantity }, auth: false }),
  updateItem: (variantId: string, quantity: number) =>
    apiRequest<Cart>(`/cart/guest/items/${encodeURIComponent(variantId)}`, { method: 'PATCH', body: { quantity }, auth: false }),
  removeItem: (variantId: string) =>
    apiRequest<Cart>(`/cart/guest/items/${encodeURIComponent(variantId)}`, { method: 'DELETE', auth: false }),
  clear: () => apiRequest<Cart>('/cart/guest', { method: 'DELETE', auth: false }),
};

export const addressApi = {
  list: (signal?: AbortSignal) => apiRequest<CustomerAddress[]>('/addresses', { signal }),
  create: (input: AddressInput) =>
    apiRequest<CustomerAddress>('/addresses', { method: 'POST', body: input }),
  update: (id: string, input: AddressUpdate) =>
    apiRequest<CustomerAddress>(`/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }),
  remove: (id: string) =>
    apiRequest<{ success: boolean }>(`/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export type WishlistEntry = {
  id: string;
  productId: string;
  createdAt: string;
  product: {
    id: string;
    name: string;
    slug: string;
    description: string;
    brand: { name: string } | null;
    images: { url: string; alt: string }[];
    variants: { id: string; price: number; currency: string }[];
  };
};
export const wishlistApi = {
  list: (signal?: AbortSignal) => apiRequest<WishlistEntry[]>('/wishlist', { signal }),
  add: (productId: string) =>
    apiRequest<{ id: string; productId: string; createdAt: string }>(`/wishlist/${encodeURIComponent(productId)}`, { method: 'POST' }),
  remove: (productId: string) =>
    apiRequest<{ success: boolean }>(`/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' }),
};

export type OrderAddressSnapshot = {
  recipient: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string;
  countryCode: string;
};
export type CustomerOrder = {
  id: string;
  number: string;
  status: string;
  currency: string;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  grandTotal: number;
  createdAt: string;
  items: { id: string; sku: string; title: string; quantity: number; unitPrice: number; total: number }[];
  payments: { id: string; provider: string; status: string; amount: number; currency: string; createdAt: string }[];
  shipments: { id: string; provider: string; trackingNumber: string | null; trackingUrl: string | null; status: string; shippedAt: string | null; deliveredAt: string | null }[];
  shippingServiceCode: string | null;
  shippingServiceName: string | null;
  shippingAddressSnapshot: OrderAddressSnapshot | null;
  shippingAddress: OrderAddressSnapshot | null;
};
export const ordersApi = {
  list: (signal?: AbortSignal) => apiRequest<CustomerOrder[]>('/orders', { signal }),
  get: (number: string, signal?: AbortSignal) => apiRequest<CustomerOrder>('/orders/' + encodeURIComponent(number), { signal }),
};

export type AdminOrder = {
  id: string;
  number: string;
  email: string;
  status: string;
  currency: string;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  grandTotal: number;
  createdAt: string;
  _count: { items: number };
  payments: { id: string; provider: string; status: string; amount: number; currency: string; createdAt: string }[];
  shippingServiceCode: string | null;
  shippingServiceName: string | null;
  shipments: { id: string; provider: string; trackingNumber: string | null; trackingUrl: string | null; status: string; shippedAt: string | null; deliveredAt: string | null }[];
};

export type AdminOrderDetail = Omit<AdminOrder, '_count'> & {
  items: { id: string; sku: string; title: string; quantity: number; unitPrice: number; total: number }[];
  shippingAddressSnapshot: OrderAddressSnapshot | null;
  shippingAddress: OrderAddressSnapshot | null;
};

export type AdminCategory = { id: string; name: string; slug: string };
export type AdminBrand = { id: string; name: string };
export type AdminProduct = {
  id: string; name: string; slug: string; description: string; status: string;
  brand: { id: string; name: string } | null;
  categories: { category: AdminCategory }[];
  images: { id: string; url: string; alt: string; position: number }[];
  variants: {
    id: string; sku: string; title: string; price: number; currency: string; weightGrams: number; isActive: boolean;
    inventory: { quantity: number; reserved: number; lowStockThreshold: number } | null;
  }[];
};
export type AdminProductInput = {
  name: string; slug: string; description: string; brandId?: string; categoryIds?: string[];
  images?: { url: string; alt: string; position?: number }[];
  variants: { sku: string; title: string; attributes: Record<string, unknown>; price: number; currency: string; weightGrams: number; quantity: number; lowStockThreshold?: number }[];
};
export const adminApi = {
  orders: (status?: string) => apiRequest<AdminOrder[]>('/admin/orders' + (status ? '?status=' + encodeURIComponent(status) : '')),
  order: (number: string) => apiRequest<AdminOrderDetail>('/admin/orders/' + encodeURIComponent(number)),
  updateOrderStatus: (number: string, input: { status: 'PROCESSING' | 'SHIPPED' | 'DELIVERED'; carrier?: string; trackingNumber?: string; trackingUrl?: string }) =>
    apiRequest<{ number: string; status: string; shipmentId: string | null }>(
      '/admin/orders/' + encodeURIComponent(number) + '/status',
      { method: 'PATCH', body: input },
    ),
  categories: () => apiRequest<AdminCategory[]>('/admin/products/categories'),
  brands: () => apiRequest<AdminBrand[]>('/admin/products/brands'),
  list: () => apiRequest<AdminProduct[]>('/admin/products'),
  create: (input: AdminProductInput) => apiRequest<AdminProduct>('/admin/products', { method: 'POST', body: input }),
  update: (id: string, input: Partial<Pick<AdminProductInput, 'name' | 'slug' | 'description' | 'categoryIds'>>) =>
    apiRequest<AdminProduct>('/admin/products/' + encodeURIComponent(id), { method: 'PATCH', body: input }),
  publish: (id: string) => apiRequest<AdminProduct>('/admin/products/' + encodeURIComponent(id) + '/publish', { method: 'POST' }),
  draft: (id: string) => apiRequest<AdminProduct>('/admin/products/' + encodeURIComponent(id) + '/draft', { method: 'POST' }),
  setInventory: (productId: string, variantId: string, quantity: number, note?: string) =>
    apiRequest<{ variantId: string; quantity: number; reserved: number; available: number }>(
      '/admin/products/' + encodeURIComponent(productId) + '/variants/' + encodeURIComponent(variantId) + '/inventory',
      { method: 'PATCH', body: { quantity, note } },
    ),
};

export type CheckoutPreview = {
  address: Pick<CustomerAddress, 'id' | 'label' | 'recipient' | 'line1' | 'line2' | 'city' | 'region' | 'postalCode' | 'countryCode' | 'phone'>;
  items: { variantId: string; sku: string; productName: string; title: string; quantity: number; unitPrice: number; currency: string; lineTotal: number; weightGrams: number; available: number }[];
  subtotal: number;
  currency: string;
  totalWeightGrams: number;
  shippingQuoted: boolean;
  taxQuoted: boolean;
  discountsApplied: boolean;
  orderCanBePlaced: boolean;
  notice: string;
};
export type ShippingRateOption = { serviceCode: string; serviceName: string; amount: number; currency: string; estimatedDays?: number };
export const checkoutApi = {
  preview: (addressId: string) => apiRequest<CheckoutPreview>('/checkout/preview', { method: 'POST', body: { addressId } }),
  shippingRates: (addressId: string) =>
    apiRequest<{ rates: ShippingRateOption[]; currency: string; totalWeightGrams: number }>('/checkout/shipping-rates', { method: 'POST', body: { addressId } }),
};
