# Global Commerce SaaS — Foundation v0.1

A multi-tenant commerce platform foundation. The repository name and product brand are provisional.

## Product scope
- SaaS platform for merchants to create and manage independent stores.
- Public marketplace for approved stores and products.
- Merchant web, mobile, and desktop experiences; customer mobile app.
- Subscription billing plus configurable sales commissions.
- English and Arabic localization, including RTL.
- AI Store Builder, visual drag-and-drop editor, Business Intelligence, and Smart Notifications are first-class product capabilities in the architecture.

## Initial stack
- NestJS + TypeScript backend
- PostgreSQL + Prisma
- Redis for cache and background jobs
- Next.js for web applications (later workspace setup)
- Flutter for merchant/customer applications (later workspace setup)

## Local backend setup
1. Copy `apps/backend/.env.example` to `apps/backend/.env` and change local secrets.
2. Start infrastructure: `docker compose up -d`
3. Install pnpm 9, then run `pnpm install` from the repository root.
4. Generate Prisma client: `pnpm --dir apps/backend prisma:generate`
5. Apply migrations: `pnpm --dir apps/backend prisma:migrate`
6. Start API: `pnpm backend:dev`

API health endpoint: `GET /api/v1/health`.

> This is a development foundation, not production-ready payment, tenancy, or security infrastructure. Do not use real customer or payment data until the security and operational controls described in `docs/SECURITY.md` are implemented and reviewed.
