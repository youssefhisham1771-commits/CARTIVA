# System Architecture — v0.1

## Architecture style
Start with a modular monolith in NestJS. Keep module boundaries explicit and communicate through application services/domain events. Extract services only when operational scale or independent deployment justifies it.

## Applications
- Next.js: marketing portal, super-admin, merchant web dashboard and public storefront rendering (can be separate deployables/workspaces).
- Flutter: merchant mobile, customer mobile, merchant Windows and macOS.
- NestJS: versioned REST API and background job producers/consumers.

## Backend modules
Identity, Access Control, Tenancy, Merchants, Stores, Domains, Catalog, Inventory, Cart, Checkout, Orders, Payments, Billing, Commissions, Ledger, Payouts, Shipping, Themes, Page Builder, AI Store Builder, Marketplace, Analytics/BI, Notifications, Support, Audit.

## Data and infrastructure
PostgreSQL is the system of record. Redis supports cache, rate limiting and job coordination. Object storage holds images and files. A CDN serves public storefront assets. Background workers process notifications, AI generation, analytics aggregation, image processing and webhooks.

## Tenant context
Resolve authenticated membership server-side. Never trust a client-supplied store ID as authorization. Every tenant-scoped query must be constrained by a verified tenant context. Add PostgreSQL RLS as defense in depth and test with pooled connections to prevent context leakage. Public storefront requests resolve a verified hostname to a store; public access is limited to published public resources.

## AI Store Builder
Use an AI provider adapter and asynchronous job. Input is merchant brief + allowed catalog/theme context. Output is versioned JSON matching the page-builder schema. Validate, moderate and store as an unpublished draft. Merchant approval is mandatory before publish. Enforce quotas, budget limits, redaction and provider data policy review.

## Drag-and-drop editor
Persist page documents as versioned JSON with allow-listed blocks, props and design tokens. Provide optimistic draft editing, autosave, revision history, preview and publish. No arbitrary JavaScript, HTML injection or untrusted template execution.

## Business Intelligence
Publish domain events through a transactional outbox. Workers aggregate daily/hourly facts by store and currency. Separate operational metrics from accounting ledger values. Document timezone, refunds, cancellations, tax and currency conversion semantics.

## Smart Notifications
Use durable outbox events and channel adapters (in-app, email, push). Include idempotency keys, retry/backoff, dead-letter handling, user preferences, template versioning and delivery telemetry.

## Payments
Provider adapters isolate subscription billing from merchant checkout. Verify webhook signatures, enforce idempotency and reconcile provider transactions. Marketplace commissions/payouts require supported connected-account or compliant payout capabilities in each launch market.

## API
REST `/api/v1`, OpenAPI contracts, request validation, consistent error envelopes, pagination and idempotency for financial mutations.
