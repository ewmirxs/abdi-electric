import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ShippingProvider, ShippingRate } from './shipping-provider';

@Injectable()
export class UnconfiguredShippingProvider implements ShippingProvider {
  readonly name = 'unconfigured';
  async quote(): Promise<ShippingRate[]> {
    throw new ServiceUnavailableException('No shipping provider is configured. Shipping has not been quoted.');
  }
  async createShipment(): Promise<never> {
    throw new ServiceUnavailableException('Shipment creation is unavailable until a shipping provider is configured.');
  }
  async track(): Promise<never> {
    throw new ServiceUnavailableException('Shipment tracking is unavailable until a shipping provider is configured.');
  }
}
