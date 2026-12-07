# Deployment guide

## Local development

1. Install Node.js 22+ and npm 10+.
2. Copy `.env.example` to `.env`. The checked-in values are development examples only. For local Compose, keep `POSTGRES_PASSWORD` aligned with the password in `DATABASE_URL`.
3. Start the database: `docker compose up -d postgres`. Redis is available as an optional development service but is not required by the current API.
4. Install dependencies: `npm install`.
5. Generate Prisma Client and apply the initial migration: `npm run db:generate && npm run db:deploy`.
6. Seed the development catalog: `npm run db:seed`.
7. Start both apps: `npm run dev`.

## Production Compose

1. Provision a host or VM with Docker Engine and Compose. Put it behind a managed TLS load balancer or configure TLS at the edge; the bundled Nginx config listens on HTTP and is not, by itself, a public TLS configuration.
2. Create a production `.env` outside source control. Set unique high-entropy `POSTGRES_PASSWORD` and `JWT_ACCESS_SECRET` values. Set `CORS_ORIGINS`, `NEXT_PUBLIC_SITE_URL`, and `NEXT_PUBLIC_API_URL` to the actual public origins (`NEXT_PUBLIC_API_URL` must include `/api/v1`). These `NEXT_PUBLIC_*` values are passed as Docker build arguments because Next.js embeds them in the browser bundle at build time. Set `TRUST_PROXY_HOPS=1` for the bundled Nginx as the only proxy; use `2` when exactly one trusted load balancer sits in front of Nginx. Set a dedicated `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 12 characters for the one-time administrator bootstrap. Never reuse development credentials.
3. Build the API image and start the database: `docker compose -f compose.production.yaml build api && docker compose -f compose.production.yaml up -d postgres`.
4. Apply migrations once per release: `docker compose -f compose.production.yaml --profile migrate run --rm migrate`.
5. Run the one-time catalog/admin seed: `docker compose -f compose.production.yaml --profile seed run --rm seed`. The seed refuses to promote an existing customer; for an existing administrator it resets the configured password and revokes active sessions.
6. Start the application: `docker compose -f compose.production.yaml up -d --build api web nginx`.
7. Verify `/api/v1/health`, `/docs`, the storefront, and database connectivity. Complete TLS, DNS, firewall, monitoring and backup setup before opening public traffic.

## Database backup and recovery

Create an encrypted logical backup using `pg_dump --format=custom --no-owner --no-acl`. Store it outside the database host, restrict access, and apply retention policies. Restore into a separate database using `pg_restore --clean --if-exists --no-owner`; verify row counts and application smoke tests before promoting the restored database. For commercial production, use managed PostgreSQL with point-in-time recovery and perform scheduled restore drills.

## Release safety

- Apply migrations as a one-off release job, not in every API container startup.
- Back up the database before destructive migrations.
- Deploy API before frontend when adding backwards-compatible endpoints; deploy schema changes with expand/migrate/contract discipline.
- Keep old API versions compatible during rolling deploys.
- Verify provider webhook delivery and idempotency before accepting real payments.
