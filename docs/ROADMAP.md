# Delivery checklist

- [x] Inspect execution environment and existing workspace
- [x] Establish monorepo, environment template and local infrastructure definition
- [x] Define architecture and operational/security documentation
- [x] Create normalized commerce schema and seed baseline
- [x] Implement customer registration, Argon2id password hashing, login, refresh-token rotation, logout and profile endpoint
- [x] Implement global API throttling and origin checks for cookie-auth endpoints
- [x] Implement authenticated customer address CRUD, default-address selection and order-history protection\n- [ ] Complete administrative RBAC policy coverage and account recovery / email verification
- [x] Implement public catalog listing and product detail API
- [x] Implement atomic inventory reserve / release / commit service
- [x] Implement authenticated and guest cart APIs, storefront UI and guest-to-account merge\n- [ ] Complete checkout and order workflows
- [x] Define fail-closed payment and shipping provider contracts
- [ ] Implement and verify real payment and shipping provider adapters
- [ ] Complete admin management and reporting surfaces
- [ ] Add integration and Playwright end-to-end suites
- [ ] Run dependency, security, accessibility and performance audits
- [ ] Deploy to a real staging environment and verify backups/restore
