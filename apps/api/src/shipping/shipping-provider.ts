export type ShippingRate = { serviceCode: string; serviceName: string; amount: number; currency: string; estimatedDays?: number };
export interface ShippingProvider {
  readonly name: string;
  quote(input: { countryCode: string; postalCode: string; weightGrams: number; subtotal: number; currency: string }): Promise<ShippingRate[]>;
  createShipment(input: { orderId: string; address: Record<string, string>; serviceCode: string }): Promise<{ trackingNumber: string; trackingUrl?: string }>;
  track(trackingNumber: string): Promise<{ status: string; occurredAt?: Date }>;
}
