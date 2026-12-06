# Security baseline

- Hash passwords with Argon2id; never log credentials or tokens.
- Use short-lived access tokens and rotated refresh sessions; revoke sessions on logout/password reset.
- Validate all DTOs, enforce ownership and role checks in the API, and rate-limit authentication and public write endpoints.
- Use parameterized Prisma queries, restrictive CORS, secure headers, HTTPS-only cookies in production, and CSRF protection for cookie-authenticated mutations.
- Verify payment webhook signatures, persist provider event IDs uniquely, and make handlers idempotent.
- Validate uploads by content type and file signature, cap size, randomize names, and store outside the web root.
- Keep secrets in a secret manager; rotate credentials and maintain append-only audit events.
- Before launch: dependency audit, SAST, DAST, threat model, restore drill and independent penetration test.
