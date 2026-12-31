# CARTIVA — Master Development Blueprint

**Document version:** 1.0  
**Last reviewed:** 2026-12-31  
**Product:** Global multi-tenant commerce SaaS  
**Status:** Living document  
**Source of truth:** This repository

## 1. Product vision

CARTIVA enables merchants to create, brand, operate, and grow independent online stores from one SaaS platform. The platform provides shared infrastructure with strict tenant isolation, merchant operations, customer storefronts, subscriptions, configurable commissions, and optional marketplace distribution.

### Product surfaces

1. Public marketing and account website.
2. Merchant dashboard.
3. Public merchant storefronts.
4. CARTIVA Super Admin dashboard.
5. Merchant mobile applications.
6. Customer marketplace/mobile experience.
7. Later: merchant desktop experiences where validated by product demand.

### Core capabilities

- Multi-tenant stores and memberships.
- Catalog, variants, media, inventory, customers, carts, checkout, orders, returns and shipping.
- Subscription billing and separately tracked sales commissions.
- Subdomains and verified custom domains.
- English and Arabic localization, including RTL.
- Themes, versioned page documents, visual editing and publishing.
- Marketplace discovery and moderation.
- AI Store Builder with structured, validated drafts and merchant approval.
- Business Intelligence and event-driven Smart Notifications.

## 2. Architecture principles

- Begin with a **modular monolith** in NestJS. Extract services only when measured operational needs justify it.
- Use a pnpm monorepo and preserve existing workspace conventions.
- PostgreSQL is the system of record; Prisma manages schema and migrations.
- Redis supports caching, rate limits and background-job coordination.
- Object storage holds uploaded media; a CDN serves public assets.
- Next.js is the planned web stack; Flutter is the planned mobile stack.
- Google Cloud is the selected cloud direction. Production services must be chosen after workload, region, compliance and cost validation.
- REST API versioning starts at `/api/v1`; publish OpenAPI contracts.
- Store money as precise decimal values with ISO currency codes. Store timestamps in UTC.
- Never trust client-supplied tenant IDs as authorization.
- Financial mutations and webhooks must be idempotent and auditable.
- AI output and merchant-authored page content are untrusted input; validate against allow-listed schemas and never execute generated code.

## 3. Delivery strategy

Deliver a usable MVP before advanced features. Keep the roadmap in this order unless an Architecture Decision Record (ADR) documents a justified change.

### Phase 00 — Product definition and planning

**Goal:** establish a shared product scope and measurable acceptance criteria.

- Confirm user roles: visitor, customer, merchant owner, store staff, platform staff and Super Admin.
- Define primary user journeys: registration, merchant onboarding, store creation, catalog setup, checkout and order fulfillment.
- Define MVP boundaries, launch markets, currencies, languages and initial payment/shipping assumptions.
- Define plan entitlements and commission principles without hard-coding unverified commercial/legal assumptions.
- Maintain PRD, architecture, database and security documents.

**Exit gate:** core journeys, roles, MVP scope and acceptance criteria are documented and reviewed.

### Phase 01 — Foundation and infrastructure

**Goal:** make local development reproducible and the backend observable.

- Maintain monorepo, pnpm workspace, Node/TypeScript and NestJS conventions.
- Maintain local PostgreSQL and Redis infrastructure.
- Validate environment configuration and keep secrets out of Git.
- Maintain Prisma generation, validation and immutable migrations.
- Implement global validation, error handling, logging and configuration checks.
- Document local setup and health checks.
- Run CI for install, Prisma validation, build and tests using the repository's actual package manager.

**Exit gate:** a clean checkout can be configured and started using documented commands; database, Redis and health checks work; CI is green.

### Phase 02 — Identity and authentication

**Goal:** provide secure account lifecycle and session management.

- Registration and unique identity handling.
- Login and password hashing.
- Access-token issuance and verification.
- Refresh-token rotation, replay protection and revocation.
- Current-user profile endpoint.
- Logout and revoke-all-sessions.
- Email verification and password recovery.
- Rate limiting, brute-force protections and security-event logging.
- MFA-ready design; require MFA for privileged roles before production.

**Exit gate:** account and session lifecycle tests pass, revoked/replayed tokens are rejected, and sensitive values are never logged.

### Phase 03 — Multi-tenancy and authorization

**Goal:** guarantee strict data isolation between stores and merchants.

- Model tenants/merchants, stores, memberships, roles and permissions.
- Resolve tenant context from trusted server-side identity and verified domain routing.
- Implement tenant guards and role/permission authorization.
- Scope every tenant-owned read and write by verified context.
- Add composite constraints and tenant-aware indexes.
- Evaluate PostgreSQL Row-Level Security as defense in depth.
- Test cross-tenant ID guessing, background jobs, pooled connections and public access.

**Exit gate:** automated negative tests prove one tenant cannot read or mutate another tenant's data through any supported path.

### Phase 04 — Store management and domains

**Goal:** allow a merchant to create and configure independent stores.

- Store creation, slug uniqueness and lifecycle states.
- Store profile, branding, contact information and policies.
- Country, currency, timezone and locale settings.
- Shipping, tax, checkout and notification settings.
- Subdomain assignment and collision handling.
- Custom-domain verification, DNS checks and SSL lifecycle.
- Store suspension and recovery workflows.

**Exit gate:** authorized merchants can create/configure stores; routing resolves only active stores and verified domains.

### Phase 05 — Catalog and inventory

**Goal:** provide safe product and stock management.

- Products, descriptions, SKU, barcode, tags and publication states.
- Categories, collections and translations.
- Variants, options, variant SKU, price and media.
- Secure image/file upload and optimization.
- Inventory levels, adjustments, movements and reservations.
- Low-stock alerts and out-of-stock behavior.
- Concurrency-safe stock validation and reservation.

**Exit gate:** catalog operations are tenant-scoped; concurrent checkout cannot oversell stock.

### Phase 06 — Storefront and theme system

**Goal:** render fast, responsive, searchable merchant storefronts.

- Resolve storefront by verified hostname.
- Homepage, category, search, listing and product-detail pages.
- Responsive and accessible layouts.
- SEO metadata, canonical URLs, sitemap and robots rules.
- Theme library and versioned design tokens.
- Draft preview and explicit publishing.
- Cache invalidation when store content changes.

**Exit gate:** published content is visible only on the correct store/domain; draft content is not public.

### Phase 07 — Cart and checkout

**Goal:** support a reliable single-store checkout.

- Guest and authenticated carts.
- Add, remove and update cart items.
- Revalidate product, variant, price, discount and inventory on the server.
- Address capture, shipping and tax calculation.
- Discount validation and checkout summary.
- Idempotent order creation and duplicate-submit protection.
- Single-store-per-order rule for the initial marketplace design.

**Exit gate:** client-supplied totals are ignored; server recomputes totals and creates one consistent order under concurrent requests.

### Phase 08 — Orders and fulfillment

**Goal:** manage the order lifecycle with traceability.

- Immutable order and item price snapshots.
- Order numbering and status history.
- Separate order, payment and fulfillment states.
- Confirmation, processing, shipment and delivery.
- Cancellation, returns, refunds and adjustments.
- Shipping provider adapters and tracking.
- Customer and merchant notifications.
- Audit trail for privileged transitions.

**Exit gate:** invalid state transitions are rejected; each valid transition is traceable and idempotent where required.

### Phase 09 — Payments and financial system

**Goal:** separate customer payments, platform subscriptions, commissions and merchant obligations.

- Provider adapter architecture for customer checkout.
- Payment intents/transactions, signature-verified webhooks and reconciliation.
- Refund and chargeback handling.
- Subscription plans, trials, renewal, upgrade, downgrade and cancellation.
- Versioned commission rules.
- Double-entry ledger and immutable financial entries.
- Merchant balances and payout workflows.
- Country-specific provider, tax, consumer-protection and payout review.

**Exit gate:** all financial movements reconcile to provider records and ledger entries; duplicate webhooks cannot duplicate money movements.

### Phase 10 — Merchant dashboard

**Goal:** give merchants one operational workspace.

- Overview and sales summaries.
- Orders, products, variants and inventory.
- Customers, discounts and returns.
- Store settings, themes and domains.
- Staff, roles and permissions.
- Subscription, invoices and billing history.
- Notifications and activity history.

**Exit gate:** merchant workflows are usable end-to-end and all operations respect membership permissions and tenant boundaries.

### Phase 11 — Super Admin dashboard

**Goal:** operate the CARTIVA platform safely.

- Platform overview and system health.
- Merchant, store and user administration.
- Subscription plans and billing oversight.
- Commission and payout oversight.
- Marketplace moderation.
- Support and incident workflows.
- Staff permissions and immutable audit logs.
- Carefully controlled support access with reason and audit trail.

**Exit gate:** platform-wide actions require privileged authorization and produce auditable records.

### Phase 12 — Marketplace

**Goal:** enable optional discovery of approved stores and products.

- Store directory and categories.
- Product discovery, search and filters.
- Featured content and moderation.
- Merchant applications and approvals.
- Reviews and abuse/reporting controls.
- Clear merchant opt-in and marketplace policies.

**Exit gate:** only eligible, approved and published content is discoverable; merchant storefronts remain independently usable.

### Phase 13 — AI Store Builder and visual editor

**Goal:** accelerate store creation without compromising safety or merchant control.

- Business onboarding wizard and brand brief.
- AI provider adapter, quotas, cost controls and privacy review.
- Generate structured theme/page drafts.
- Validate output against versioned allow-listed schemas.
- Visual section editor with add/remove/reorder and responsive preview.
- Autosave, undo/redo, revision history and preview.
- Explicit merchant approval before publishing.
- Never execute AI-generated scripts or arbitrary templates.

**Exit gate:** generated content is schema-valid, reviewable, editable and unpublished until merchant approval.

### Phase 14 — Analytics and smart notifications

**Goal:** provide trustworthy business insights and durable event-driven communication.

- Define metric semantics, currency and timezone treatment.
- Sales, order, product, customer and inventory analytics.
- Platform subscription, GMV and commission analytics.
- Transactional outbox and background aggregation.
- In-app, email and push channel adapters.
- Templates, preferences, retries, deduplication and delivery telemetry.

**Exit gate:** analytics reconcile to defined source data; notifications are durable, deduplicated and observable.

### Phase 15 — Mobile applications

**Goal:** provide a focused mobile experience for merchants and customers.

- Flutter project and shared API contracts.
- Authentication and secure session handling.
- Merchant orders, products, inventory and analytics.
- Push notifications and deep links.
- Localization and RTL.
- Customer shopping experience if validated by MVP demand.
- Android/iOS builds, signing, accessibility and device testing.

**Exit gate:** critical mobile journeys pass on supported devices and builds are reproducible.

### Phase 16 — Security, quality and performance

**Goal:** validate production readiness across the complete platform.

- Unit, integration, API and end-to-end tests.
- Tenant-isolation and authorization test suite.
- Dependency, secret and container scanning.
- XSS, CSRF (where applicable), injection, upload and webhook reviews.
- Database indexing and query analysis.
- Load, soak and failure-recovery testing.
- Backup restoration drill and incident runbooks.
- Accessibility, privacy and data-retention review.

**Exit gate:** no unresolved critical/high-risk findings without an explicitly accepted mitigation; recovery and load-test targets are documented and met.

### Phase 17 — Google Cloud deployment and launch

**Goal:** deploy a monitored, recoverable production system.

Candidate services (final choices depend on workload and cost validation):

- Cloud Run for containerized web/API workloads.
- Cloud SQL for PostgreSQL.
- Memorystore for Redis where managed Redis is appropriate.
- Cloud Storage for media.
- Cloud CDN and Cloud DNS for delivery and domains.
- Secret Manager for secrets.
- Cloud Build or GitHub Actions for CI/CD.
- Cloud Logging and Cloud Monitoring for operations.

Tasks:

- Separate development, staging and production projects/environments.
- Configure IAM with least privilege and budget alerts.
- Build immutable production images.
- Run reviewed database migrations.
- Configure secrets, domains, TLS and storage access.
- Configure backups, retention and restore drills.
- Configure alerts, error monitoring and operational dashboards.
- Run staging acceptance and production smoke tests.
- Prepare rollback, incident and launch runbooks.

**Exit gate:** production deployment is repeatable, monitored, backed up, restorable and passes launch-readiness review.

## 4. Release strategy

### MVP
Foundation, identity, tenant isolation, store management, catalog/inventory, basic storefront, cart/checkout, orders, an initial supported payment flow, merchant dashboard, minimal Super Admin operations and production deployment.

### V1
Subscriptions, commissions/ledger, custom domains, richer themes/editor, staff permissions, analytics, notifications, marketplace and merchant mobile app.

### V2
AI Store Builder, advanced BI, expanded marketplace, deeper automation, additional payment/shipping integrations and broader international expansion.

Release scope is a planning baseline, not a promise of dates. Country availability and financial integrations require separate validation.

## 5. Related documents

- [Product requirements](PRD.md)
- [System architecture](ARCHITECTURE.md)
- [Database design](DATABASE.md)
- [Security baseline](SECURITY.md)
- [Phase tracker](PHASE_TRACKER.md)
- [Definition of Done](DEFINITION_OF_DONE.md)
- [Generated project status](PROJECT_STATUS.md)
- [Roadmap](ROADMAP.md)

## 6. Change control

Any material change to tenancy, authentication, financial accounting, domain routing, AI execution boundaries or deployment architecture must be documented in an ADR under `docs/ADR/`. Update the PRD/architecture/database/security documents when implementation decisions change. Do not mark a phase complete solely because code was committed or a build passed.

## 7. Current implementation snapshot — 2026-12-31

**Active focus (reviewed 2026-12-31):** Phase 03 — Multi-tenancy and authorization, specifically PostgreSQL RLS and cross-store isolation validation. Phase 01 still has remaining foundation/CI exit-gate work; development has advanced into tenancy while those items remain open.

### Verified implementation evidence
- Local workspace is at `E:\CARTIVA`; pnpm dependencies and lockfile are present.
- Prisma Client generation succeeded (Prisma 6.19.3) and the schema loaded successfully.
- Backend health endpoint previously returned `status: ok`, with PostgreSQL and Redis both reporting `ok`.
- Docker backend image `cartiva-backend:local` was built successfully after correcting the Prisma workspace path.
- Authentication work exists on the separate `feature/authentication` branch; its tracker currently records 7/14 verified tasks.
- Tenancy implementation exists on `feature/tenancy-foundation`: `StoreMembershipGuard`, `CurrentStore` decorator, `StoreScopedPrismaService`, their unit specs, and a PostgreSQL RLS migration.
- Store membership is resolved server-side for the authenticated user and active store membership; the request's store ID is not treated as authorization by itself.
- RLS migration applies to `subscriptions`, `domains`, `products`, and `product_variants`. The user confirmed `product_variants` has both row security and forced row security enabled.
- Subscription RLS tests previously passed for cross-store read, update and insert isolation. Temporary test-data cleanup was verified with zero remaining test plans, users, merchants, stores and subscriptions.

### Remaining validation / blockers
- Product-variant cross-store read/write behavior has not yet been fully tested; RLS being enabled/forced is not proof that every policy path behaves correctly.
- Tenant Guard integration and API-level cross-tenant negative tests remain outstanding.
- Background jobs and connection-pool tenant-context isolation remain unverified.
- CI/package-manager alignment, clean-checkout validation and Phase 01 exit gate remain open.
- Blueprint automation changes are still on `docs/project-blueprint-automation` and PR #2 is open; they are not yet merged into `feature/google-cloud-foundation`.
- No Google Cloud production resources are provisioned; region and cost decisions remain subject to validation.

### Next checkpoint
Finish product-variant RLS read/write isolation tests, then exercise the NestJS guard and scoped Prisma service through API-level cross-tenant tests. Verify tenant context is transaction-local and does not leak across pooled connections or background jobs. Keep all negative tests and cleanup evidence before checking the corresponding phase tasks.
