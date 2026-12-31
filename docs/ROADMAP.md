# CARTIVA Roadmap

This file is a concise release-oriented index. The authoritative phase-by-phase task list is [MASTER_BLUEPRINT.md](MASTER_BLUEPRINT.md), and verified execution progress is tracked in [PHASE_TRACKER.md](PHASE_TRACKER.md).

## MVP — first usable commercial release

1. Foundation and reproducible infrastructure.
2. Identity and authentication.
3. Multi-tenancy and authorization.
4. Store management and domain routing.
5. Product catalog and inventory.
6. Basic storefront and themes.
7. Cart and checkout.
8. Orders and fulfillment.
9. Initial payment integration and financial controls.
10. Merchant dashboard.
11. Minimal Super Admin operations.
12. Google Cloud staging and production deployment.

## V1 — commercial platform

- Subscription lifecycle and billing.
- Versioned commissions, ledger and merchant payouts.
- Custom domains and richer theme system.
- Visual page editor.
- Staff management and permissions.
- Business analytics and smart notifications.
- Marketplace discovery and moderation.
- Merchant mobile application.

## V2 — advanced platform

- AI Store Builder.
- Advanced Business Intelligence.
- Expanded marketplace and automation.
- Additional payment and shipping integrations.
- Wider international expansion and scalability improvements.

## Delivery rules

- Do not start a dependent phase before its prerequisite exit gate is met.
- Each feature must pass the [Definition of Done](DEFINITION_OF_DONE.md).
- Update the phase tracker only with verified evidence.
- Record material architecture changes in `docs/ADR/`.
- Do not treat planned services or integrations as implemented until tested in the target environment.
