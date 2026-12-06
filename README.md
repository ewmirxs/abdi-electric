# Atelier Commerce Platform

A production-oriented international commerce monorepo. The storefront and API are separate deployable applications; PostgreSQL is the source of truth for commerce data.

## Requirements
- Node.js 22+
- npm 10+
- Docker Engine + Docker Compose (for PostgreSQL and Redis)

## Quick start
1. `cp .env.example .env`. The example values are for local development only. Keep `POSTGRES_PASSWORD` aligned with `DATABASE_URL`.
2. `docker compose up -d postgres redis`
3. `npm install`
4. `npm run db:generate && npm run db:deploy && npm run db:seed`
5. `npm run dev`

Storefront: http://localhost:3000 · API: http://localhost:4000/api/v1 · Swagger: http://localhost:4000/docs

## Workspaces
- `apps/web`: Next.js storefront and current account/cart/admin status pages
- `apps/api`: NestJS REST API, authentication, catalog and inventory domain
- `packages/shared`: shared typed contracts and commerce calculations
- `apps/api/prisma`: normalized relational schema, initial migration and seed
- `infra`: reverse-proxy configuration
- `docs`: architecture, API, security, operations, deployment and delivery status

## Important launch constraints
Payment and shipping provider interfaces are defined, but no live provider is configured. The default payment provider fails closed and does not create a payment. Customer registration/login and rotating refresh sessions are implemented at the API level; the account UI, password recovery and email verification remain outstanding. Cart, checkout, order creation and the administration APIs are not yet implemented. See [delivery status](docs/STATUS.md) for verified work and remaining requirements.

The production Compose file is a deployment baseline, not a turnkey public launch. Configure real secrets, DNS, TLS termination, backups, monitoring and provider credentials before exposing the service.
