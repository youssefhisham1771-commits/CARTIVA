# CARTIVA — Global Commerce SaaS

CARTIVA is a multi-tenant commerce SaaS platform for merchants to create, brand and operate independent online stores, with platform administration, subscription billing, configurable commissions and an optional marketplace.

## Product scope

- Independent merchant stores with strict tenant isolation.
- Merchant dashboard and public storefronts.
- Platform Super Admin operations.
- Catalog, variants, inventory, checkout, orders and fulfillment.
- Subscription billing and separately tracked commission/ledger accounting.
- Subdomains and verified custom domains.
- English and Arabic localization, including RTL.
- Marketplace discovery and moderation.
- AI Store Builder, visual editor, Business Intelligence and Smart Notifications.
- Planned Next.js web applications and Flutter mobile applications.

## Initial technology direction

- NestJS + TypeScript backend.
- PostgreSQL + Prisma.
- Redis for cache, rate limits and background jobs.
- pnpm monorepo.
- Next.js for web applications.
- Flutter for mobile applications.
- Google Cloud for the planned production cloud platform.

## Project documentation

Start here before implementing a new feature:

| Document | Purpose |
|---|---|
| [Master Blueprint](docs/MASTER_BLUEPRINT.md) | Full phased engineering plan and release strategy |
| [Phase Tracker](docs/PHASE_TRACKER.md) | Human-verified task checklist |
| [Project Status](docs/PROJECT_STATUS.md) | Automatically generated progress summary |
| [Definition of Done](docs/DEFINITION_OF_DONE.md) | Required completion and evidence gates |
| [Product Requirements](docs/PRD.md) | Product scope and acceptance requirements |
| [Architecture](docs/ARCHITECTURE.md) | System boundaries and technical principles |
| [Database Design](docs/DATABASE.md) | Data model conventions and schema slices |
| [Security Baseline](docs/SECURITY.md) | Security requirements |
| [Roadmap](docs/ROADMAP.md) | Release sequencing |

### Automatic project status

Update checkboxes in `docs/PHASE_TRACKER.md` only after the task is verified. GitHub Actions runs `scripts/generate-project-status.mjs` and refreshes `docs/PROJECT_STATUS.md`. Pull requests validate that the generated report is current.

A green CI run does not automatically mark a product phase complete. See [Definition of Done](docs/DEFINITION_OF_DONE.md).

## Local backend setup

1. Copy `apps/backend/.env.example` to `apps/backend/.env` and replace local secrets.
2. Start local infrastructure: `docker compose up -d`.
3. Install pnpm 9 and run `pnpm install` from the repository root.
4. Generate Prisma client: `pnpm --dir apps/backend prisma:generate`.
5. Apply migrations using the documented backend Prisma script.
6. Start the API: `pnpm backend:dev`.

API health endpoint: `GET /api/v1/health`.

> **Development status:** CARTIVA is under active development. Do not use real customer or payment data until tenant isolation, payment, security and operational controls have been implemented and reviewed.
