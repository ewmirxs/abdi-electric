# ABDI ELECTRIC

A bilingual-ready commerce platform for electrical supplies, smart-home products, lighting, CCTV and industrial equipment. The platform is designed for the Iranian market first, with an architecture that can expand to additional markets.

## Requirements
- Node.js 22+
- npm 10+
- Docker Engine + Docker Compose (for PostgreSQL and Redis)

## Quick start
1. `cp .env.example .env`. Example values are for local development only. Keep `POSTGRES_PASSWORD` aligned with `DATABASE_URL`.
2. `docker compose up -d postgres redis`
3. `npm install`
4. `npm run db:generate && npm run db:deploy && npm run db:seed`
5. `npm run dev`

Storefront: http://localhost:3000 · API: http://localhost:4000/api/v1 · Swagger: http://localhost:4000/docs

Health endpoints:
- `GET /api/v1/health/live`: process liveness.
- `GET /api/v1/health/ready`: database readiness; returns HTTP 503 when PostgreSQL is unavailable.

## Workspaces
- `apps/web`: Next.js storefront
- `apps/api`: NestJS REST API, authentication, catalog and inventory domain
- `packages/shared`: shared typed contracts and commerce calculations
- `apps/api/prisma`: relational schema, initial migration and seed
- `infra`: reverse-proxy configuration
- `docs`: architecture, API, security, operations, deployment and delivery status

The seed creates the base CUSTOMER and ADMIN roles, ABDI ELECTRIC brand, and seven electrical-product categories. It does not create sample products or fictional stock; the former starter demo product is moved to DRAFT without deleting records that historical orders may reference.

## Important launch constraints
Payment and shipping provider interfaces are defined, but no live provider is configured. The default payment provider fails closed and does not create a payment. Customer registration/login and rotating refresh sessions are implemented at the API level; account UI, password recovery and email verification remain outstanding. Cart, checkout, order creation and administration APIs are not yet implemented. See [delivery status](docs/STATUS.md) for verified work and remaining requirements.

The production Compose file is a deployment baseline, not a turnkey public launch. Configure real secrets, DNS, TLS termination, backups, monitoring and provider credentials before exposing the service.
