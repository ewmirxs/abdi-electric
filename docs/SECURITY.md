# Security baseline

- Hash passwords with Argon2id; never log credentials or tokens.
- Use short-lived access tokens and rotated refresh sessions; revoke sessions on logout. The production seed password-reset path revokes existing administrator sessions.
- Validate all DTOs, enforce ownership and role checks in the API, and rate-limit authentication and public write endpoints.
- Use parameterized Prisma queries, restrictive CORS, Helmet security headers, HTTPS-only cookies in production, `SameSite=Strict` cookies and Origin allowlisting for cookie-authenticated browser mutations. A synchronizer CSRF token is not implemented; reassess if cross-site flows are introduced.
- Verify payment webhook signatures, persist provider event IDs uniquely, and make handlers idempotent.
- Validate uploads by content type and file signature, cap size, randomize names, and store outside the web root.
- Keep secrets in a secret manager; rotate credentials and maintain audit events for stock adjustments. The current rate limiter is in-memory and must move to shared storage before horizontally scaling API instances.
- Dependency tree currently passes `npm audit --audit-level=moderate`, but the generated `package-lock.json` is not committed; commit it and use `npm ci` in CI and Docker before launch.
- Before launch: SAST, DAST, threat model, restore drill, independent penetration test, TLS validation, secrets review, access-control review and payment-webhook verification.
