# Database Design — v0.1

## Conventions
PostgreSQL; UUID primary keys; UTC `timestamptz`; `numeric(20,4)` for money; ISO-4217 currency code stored with each monetary amount; explicit foreign keys and unique constraints; migrations are immutable history.

## Initial Prisma models
- User
- Merchant, MerchantMembership
- Store, StoreMembership
- Plan, PlanFeature, Subscription
- Domain
- Product, ProductVariant

## Next schema slices
1. Auth sessions, verification tokens and MFA factors.
2. Categories, collections, media and product translations.
3. Inventory locations, levels, reservations and movements.
4. Customers, addresses, carts, orders, order items and order status history.
5. Payment intents, provider transactions, refunds and webhook inbox.
6. Commission rules, ledger accounts, ledger transactions/entries and payouts.
7. Themes, theme versions, page documents, editor revisions and publish records.
8. AI generation jobs, prompts/versions, generated drafts and usage records.
9. Analytics events and aggregated facts.
10. Notification outbox, templates, preferences, deliveries and attempts.

## Tenant safety
All store-owned records carry `store_id` and have tenant-scoped indexes/constraints. Add composite foreign keys where they prevent cross-store references. RLS policies must use a transaction-local tenant context set by trusted server code; test connection-pool reset behavior. Do not treat RLS as a replacement for service-level authorization.

## Financial integrity
Store immutable order-item snapshots. Keep platform subscription billing separate from merchant order payments. Use idempotency keys and a double-entry ledger for platform/merchant obligations. Never calculate balances by summing mutable order rows alone.
