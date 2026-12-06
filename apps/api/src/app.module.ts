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
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'] }), ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }])], controllers: [ProductsController, AuthController, HealthController], providers: [PrismaService, ProductsService, AuthService, AccessTokenGuard, RolesGuard, InventoryService, { provide: APP_GUARD, useClass: ThrottlerGuard }] })
export class AppModule {}
