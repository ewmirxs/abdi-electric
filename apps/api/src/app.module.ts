import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaService } from './prisma.service';
import { ProductsController } from './products/products.controller';
import { ProductsService } from './products/products.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { AccessTokenGuard } from './auth/access-token.guard';
import { RolesGuard } from './auth/roles.guard';
import { HealthController } from './health.controller';
import { InventoryService } from './inventory/inventory.service';
import { CartController } from './cart/cart.controller';
import { CartService } from './cart/cart.service';
import { GuestCartController } from './cart/guest-cart.controller';
import { AddressController } from './addresses/address.controller';
import { AddressService } from './addresses/address.service';
import { WishlistController } from './wishlist/wishlist.controller';
import { WishlistService } from './wishlist/wishlist.service';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { AdminProductsController } from './admin/admin-products.controller';
import { AdminProductsService } from './admin/admin-products.service';
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'] }), ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }])], controllers: [ProductsController, AuthController, HealthController, CartController, GuestCartController, AddressController, WishlistController, OrdersController, AdminProductsController], providers: [PrismaService, ProductsService, AuthService, AccessTokenGuard, RolesGuard, InventoryService, CartService, AddressService, WishlistService, OrdersService, AdminProductsService, { provide: APP_GUARD, useClass: ThrottlerGuard }] })
export class AppModule {}
