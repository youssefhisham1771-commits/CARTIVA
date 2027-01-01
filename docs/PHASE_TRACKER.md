# CARTIVA Phase Tracker

> **How to use:** check a task only after its implementation and evidence have been reviewed. This file is the human-maintained source for phase progress. The generated `PROJECT_STATUS.md` is rebuilt automatically by GitHub Actions whenever this file changes.
>
> A checked box means the task is verified, not merely started. Do not check a whole phase because a branch exists or a build passes.
> Update the current-focus comment below whenever the active development phase changes.
>
<!-- current-focus: Phase 03 — Multi-tenancy and authorization (PostgreSQL RLS and cross-store isolation validation) -->
>
> **Checkpoint reviewed:** 2027-01-01. Products API work and local validation have advanced. Backend build passed; the latest local Jest run reported 3 passing suites (Products API e2e, auth service, store-scoped Prisma service), and an unauthorized store API request returned the expected 403. These local results must be committed/pushed and confirmed in CI before being treated as remote evidence. Database-level cross-store RLS assertions for product_variants remain incomplete: temporary fixture setup failed on required updated_at fields before assertions ran and the transactions were rolled back. Keep the tracker counts unchanged until durable evidence is available.

## Phase 00 — Product definition and planning

- [x] Product requirements document exists.
- [x] Architecture baseline is documented.
- [x] Initial database conventions and schema slices are documented.
- [x] MVP acceptance gates are documented.
- [ ] User journeys and role/permission matrix reviewed and approved.
- [ ] MVP launch-country, currency, payment and shipping assumptions validated.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 01 — Foundation and infrastructure

- [x] Monorepo and pnpm workspace established.
- [x] NestJS backend application established.
- [x] Local PostgreSQL and Redis infrastructure configured.
- [x] Prisma schema, generation and initial migrations established.
- [x] Backend health endpoint implemented and exercised.
- [x] Backend build and Prisma validation exercised locally.
- [x] Production multi-stage Dockerfile and `.dockerignore` added.
- [x] Local backend container image `cartiva-backend:local` built successfully after Prisma workspace-path fix.
- [x] Backend health endpoint confirmed PostgreSQL and Redis connectivity (`status: ok`, database: ok, redis: ok).
- [ ] CI workflow uses pnpm and runs the intended validation/test suite reliably.
- [ ] Global validation, error envelope, structured logging and configuration validation reviewed.
- [ ] Clean-checkout setup verified from documented instructions.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 02 — Identity and authentication

- [x] Login flow exercised.
- [x] Access-token issuance exercised.
- [x] Refresh-token flow exercised.
- [x] Current-user endpoint `GET /api/v1/auth/me` exercised.
- [x] Refresh-token replay protection exercised.
- [x] Password-change flow rejects the old password after a successful change.
- [x] Authentication test suite reported 4 suites and 28 tests passing.
- [ ] Registration and duplicate-account behavior fully tested.
- [ ] Email verification implemented and tested.
- [ ] Forgot/reset password implemented and tested.
- [ ] Logout and revoke-all-sessions implemented and tested.
- [ ] Rate limiting, brute-force protections and security-event logging reviewed.
- [ ] Session lifecycle and privileged-account MFA requirements reviewed.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 03 — Multi-tenancy and authorization

- [x] Tenant/merchant/store/membership data model implemented.
- [x] Tenant context resolved from trusted server-side membership lookup; client store ID is only a lookup selector.
- [x] Store membership authorization guard implemented with active-membership enforcement.
- [ ] Role and permission model implemented and tested.
- [ ] Tenant-scoped queries and composite constraints reviewed.
- [x] PostgreSQL RLS defense-in-depth implemented for subscriptions, domains, products and product_variants; database flags confirmed enabled and forced.
- [ ] Cross-tenant read/write negative tests pass.
- [ ] Background jobs and connection-pool tenant-context isolation tested.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 04 — Store management and domains

- [ ] Store creation, slug uniqueness and lifecycle implemented.
- [ ] Store profile and settings implemented.
- [ ] Currency, locale and timezone settings implemented.
- [ ] Subdomain routing implemented and tested.
- [ ] Custom-domain verification and SSL lifecycle implemented.
- [ ] Store suspension and recovery workflows tested.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 05 — Catalog and inventory

- [ ] Product CRUD and publication states implemented.
- [ ] Categories, collections and translations implemented.
- [ ] Product variants, SKU and pricing implemented.
- [ ] Secure media upload and optimization implemented.
- [ ] Inventory levels, movements and reservations implemented.
- [ ] Low-stock and out-of-stock behavior implemented.
- [ ] Concurrent stock validation prevents overselling.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 06 — Storefront and theme system

- [ ] Storefront hostname resolution is tenant-safe.
- [ ] Homepage, listing, category and product pages implemented.
- [ ] Search, filtering and sorting implemented.
- [ ] Responsive/accessibility checks pass.
- [ ] SEO metadata, sitemap and robots rules implemented.
- [ ] Theme configuration and preview/publish workflow implemented.
- [ ] Draft content is not publicly accessible.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 07 — Cart and checkout

- [ ] Guest and authenticated cart flows implemented.
- [ ] Cart item and quantity validation implemented.
- [ ] Server recalculates prices, discounts, shipping and tax.
- [ ] Inventory is validated/reserved safely.
- [ ] Checkout creates a single-store order.
- [ ] Idempotency and duplicate-submit tests pass.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 08 — Orders and fulfillment

- [ ] Immutable order/item snapshots implemented.
- [ ] Order, payment and fulfillment states separated.
- [ ] Validated order transition service implemented.
- [ ] Cancellation, return and refund workflows implemented.
- [ ] Shipping integration and tracking implemented.
- [ ] Order event/audit history implemented.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 09 — Payments and financial system

- [ ] Payment provider adapter and verified webhooks implemented.
- [ ] Payment idempotency and reconciliation tested.
- [ ] Refund and chargeback handling implemented.
- [ ] Subscription plans and lifecycle implemented.
- [ ] Versioned commission rules implemented.
- [ ] Double-entry ledger implemented and reconciled.
- [ ] Merchant balance and payout workflow validated for launch markets.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 10 — Merchant dashboard

- [ ] Dashboard overview and sales summaries implemented.
- [ ] Orders, products and inventory workflows integrated.
- [ ] Customer, discount and return workflows integrated.
- [ ] Store settings, themes and domains integrated.
- [ ] Staff roles and permissions integrated.
- [ ] Subscription, invoices and billing history integrated.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 11 — Super Admin dashboard

- [ ] Platform overview and health implemented.
- [ ] Merchant/store/user administration implemented.
- [ ] Plans, subscriptions and financial oversight implemented.
- [ ] Moderation and support workflows implemented.
- [ ] Staff permissions and audit logs implemented.
- [ ] Sensitive support access is controlled and audited.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 12 — Marketplace

- [ ] Store directory and categories implemented.
- [ ] Product discovery/search/filter implemented.
- [ ] Merchant opt-in and approval flow implemented.
- [ ] Moderation and reporting controls implemented.
- [ ] Reviews and abuse controls implemented.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 13 — AI Store Builder and visual editor

- [ ] AI provider adapter, quotas and cost controls implemented.
- [ ] Structured AI drafts validated against versioned schemas.
- [ ] Merchant approval is required before publishing.
- [ ] Allow-listed visual sections and properties implemented.
- [ ] Drag/reorder, responsive preview and autosave implemented.
- [ ] Undo/redo, revision history and publishing implemented.
- [ ] No generated code or arbitrary scripts are executed.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 14 — Analytics and smart notifications

- [ ] Metric definitions and currency/timezone semantics documented.
- [ ] Store analytics implemented and reconciled.
- [ ] Platform analytics implemented and reconciled.
- [ ] Transactional outbox and aggregation jobs implemented.
- [ ] In-app/email/push notification adapters implemented.
- [ ] Retry, deduplication, preferences and delivery telemetry tested.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 15 — Mobile applications

- [ ] Flutter application structure and API contracts established.
- [ ] Secure authentication/session handling implemented.
- [ ] Merchant order/product/inventory workflows implemented.
- [ ] Push notifications and deep links implemented.
- [ ] Arabic/English and RTL verified.
- [ ] Android/iOS builds and device tests pass.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 16 — Security, quality and performance

- [ ] Unit, integration and end-to-end suites pass.
- [ ] Tenant isolation and authorization suites pass.
- [ ] Dependency, secret and container scans reviewed.
- [ ] Application, upload and webhook security reviewed.
- [ ] Performance/load tests meet documented targets.
- [ ] Backup restoration and incident drills pass.
- [ ] No unresolved critical/high-risk security findings without an accepted mitigation.
- [ ] Phase exit gate reviewed and accepted with evidence.

## Phase 17 — Google Cloud deployment and launch

- [ ] Staging and production environments separated.
- [ ] IAM, billing budgets and secrets configured.
- [ ] Production database, cache and object storage configured.
- [ ] CI/CD and reviewed migrations configured.
- [ ] Domains, TLS and CDN configured.
- [ ] Backups and restore drill verified.
- [ ] Monitoring, logs and alerts configured.
- [ ] Rollback and incident runbooks documented.
- [ ] Production smoke tests and launch-readiness review pass.
- [ ] Phase exit gate reviewed and accepted with evidence.

