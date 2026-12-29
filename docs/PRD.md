# Product Requirements Document — v0.1

## Vision
A global SaaS commerce platform where merchants create independent branded stores, manage commerce operations, and optionally participate in a platform marketplace. The platform earns subscription revenue and configurable transaction commissions.

## Audiences and roles
Platform administrators and staff; merchant owners and staff; customers; support agents. A user identity may participate in multiple merchants/stores and may also shop as a customer.

## Product surfaces
1. Main marketing and account website.
2. Super Admin web dashboard.
3. Merchant web dashboard.
4. Public merchant storefronts.
5. Merchant mobile app (iOS/Android) and desktop app (Windows/macOS).
6. Customer marketplace mobile app (iOS/Android).

## Core capabilities
- Authentication, account recovery, email verification, MFA support.
- Merchant onboarding and multiple stores per merchant subject to plan entitlements.
- Multi-tenant catalog, variants, inventory, orders, customers, checkout, shipping and returns.
- Subscription billing and transaction commissions, tracked separately.
- Marketplace discovery with merchant/store/product moderation and approval.
- Subdomains and verified custom domains.
- English and Arabic localization, including RTL.
- Theme library and storefront publishing.

## Required advanced capabilities (first-class architecture scope)
### AI Store Builder
Merchant describes the brand, audience, products and desired style. AI generates a structured store draft: theme recommendation, page/section composition, copy suggestions, palette and imagery guidance. AI output is validated against an allow-listed theme schema; it cannot execute arbitrary code or publish without merchant review. Track prompt/version, generated draft, approvals and usage limits. Include provider abstraction, moderation, cost controls and data privacy boundaries.

### Drag-and-Drop Editor
Visual editor for approved page sections and layout settings. Support add/remove/reorder, responsive preview, undo/redo, autosave drafts, version history, preview and explicit publish. Persist a versioned JSON document validated against a schema. Do not allow arbitrary uploaded scripts or executable templates.

### Business Intelligence
Store-level reporting for sales, orders, product performance, customer cohorts/retention and inventory. Platform-level analytics for merchants, subscriptions, GMV, commissions and platform revenue. Define metric semantics and timezone/currency treatment. Start with asynchronous aggregation jobs and precomputed daily facts; do not run expensive analytics against checkout-critical tables.

### Smart Notifications
Event-driven notifications for new orders, payment changes, low stock, subscription lifecycle and operational alerts. Support in-app, email and push channels, preferences, templates, retries, deduplication, delivery status and per-plan limits. Use an outbox/event pattern so notifications are not lost when business transactions commit.

## Marketplace rules
Only approved stores and published/approved products are discoverable. Initial checkout is single-store per order. Marketplace ranking and featuring are platform-controlled, with transparent merchant policies.

## Financial rules
Subscription billing and store transaction settlement are distinct. Orders store immutable price/tax/shipping/discount snapshots. Commission rules are versioned and applied at a defined order/payment event. Refunds and chargebacks must reverse or adjust commission and ledger entries. Actual payouts require a provider that supports connected merchant accounts or a compliant payout flow in the relevant countries.

## Non-functional requirements
Tenant isolation; server-side authorization; audit trails; encrypted transport and storage; idempotent payment/webhook handling; UTC timestamps; decimal money amounts with ISO currency; accessible responsive UI; SEO storefront rendering; backup and recovery; monitoring; rate limits.

## MVP acceptance gates
- A merchant can register, create a store, and manage store membership.
- A store's data cannot be accessed by another tenant, including by guessing IDs.
- Products/variants and stock can be managed safely.
- Checkout validates prices and stock on the server and creates a single-store order.
- Subscription state and commission accounting are independent and auditable.
- Storefront resolves only verified domains and published content.
- Editor saves validated drafts and requires explicit publish.
- AI output is structured, schema-validated and merchant-approved.
- BI metrics have documented definitions and do not block transactional workflows.
- Notification events are durable, deduplicated and observable.
