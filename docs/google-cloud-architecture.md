# CARTIVA — Google Cloud Architecture & Deployment Plan

Status: Proposed foundation; no Google Cloud resources have been provisioned.
Target branch: `feature/google-cloud-foundation`
Application baseline: NestJS modular monolith, Prisma, PostgreSQL, Redis, pnpm workspace.

## 1. Goals
- Deploy CARTIVA on Google Cloud without disrupting local development.
- Keep the application portable through containers and environment-based configuration.
- Keep tenant data in PostgreSQL; Redis is only for ephemeral/cache/rate-limit data.
- Avoid provisioning production resources until project ownership, billing controls, region, and deployment configuration are reviewed.
- Prefer managed services over self-managed virtual machines.

## 2. Initial service mapping
| CARTIVA responsibility | Google Cloud service | Notes |
| --- | --- | --- |
| NestJS API | Cloud Run service | Container-based; stateless; request-based billing initially. |
| Next.js apps (when present) | Cloud Run service(s) | Separate services for dashboard/storefront only when the apps exist. |
| PostgreSQL | Cloud SQL for PostgreSQL | Private connectivity preferred; backups and point-in-time recovery configured before production data. |
| Redis | Memorystore for Redis | Private IP/VPC connectivity; not a system of record. |
| Product and user uploads | Cloud Storage | Use signed URLs and least-privilege service accounts. |
| Container images | Artifact Registry | Separate dev/prod image tags; immutable release tags recommended. |
| Secrets | Secret Manager | No credentials committed to Git or baked into images. |
| Build and deployment | Cloud Build + GitHub integration/workflow | Deploy only after tests and image build pass. |
| Logs and metrics | Cloud Logging + Cloud Monitoring | Alerts for error rate, latency, saturation, DB connections, and budget. |
| Async work (later) | Cloud Tasks and/or Cloud Run Jobs | Introduce when email, webhook, and order workflows require durable retries. |

## 3. Region strategy
All stateful services and the API should start in one region to reduce latency, networking complexity, and inter-region transfer.

Candidate for initial evaluation: `me-central1` (Doha). It is geographically relevant to the Middle East and is listed in current Google Cloud region documentation for Cloud Run, Cloud SQL for PostgreSQL, and Memorystore for Redis.

Alternative to evaluate: `europe-west3` (Frankfurt), especially if early customer concentration is expected to be European.

Do not provision until the owner confirms the initial customer geography and the current service/feature availability and pricing in the Google Cloud Console. The region chosen for Cloud SQL cannot simply be changed in place; migration would be required.

References:
- Cloud Run regions: https://cloud.google.com/run/docs/locations
- Cloud SQL for PostgreSQL regions: https://cloud.google.com/sql/docs/postgres/locations
- Memorystore for Redis regions: https://cloud.google.com/memorystore/docs/redis/regions

## 4. Network and security principles
- Cloud Run API must not trust arbitrary forwarded headers. Configure trusted proxy behavior only after selecting the ingress/load-balancer topology.
- Cloud SQL and Memorystore should not be exposed to the public internet. Prefer private IP connectivity and least-privilege service identities.
- Use a dedicated service account per workload; do not use broad project-owner credentials at runtime.
- Store production secrets in Secret Manager and grant access only to the relevant service account.
- Keep CORS origins explicit and environment-specific.
- Use HTTPS for all public endpoints.
- Configure Cloud SQL backups, point-in-time recovery, deletion protection where supported, and a tested restore procedure before production.
- Set Cloud Run minimum/maximum instances and Cloud SQL connection limits deliberately; use Prisma connection pooling appropriate to the database tier.
- Apply budget alerts and billing notifications. Budget alerts notify; they are not a hard spending cap.

## 5. Containerization requirements
The repository currently has no backend Dockerfile. Before deployment:
1. Add a production multi-stage Dockerfile compatible with the pnpm workspace.
2. Generate Prisma Client during image build.
3. Run database migrations as a controlled release step (`prisma migrate deploy`), not on every API instance startup.
4. Run the application as a non-root user.
5. Expose the configured application port and bind NestJS to `0.0.0.0`.
6. Add a Cloud Run-compatible health/readiness endpoint and graceful shutdown behavior.
7. Keep local Docker Compose for PostgreSQL and Redis unchanged.

## 6. Deployment stages
### Stage A — Repository readiness
- Confirm current backend build/test baseline.
- Add production Dockerfile and `.dockerignore`.
- Add environment-variable validation and production startup checks.
- Add CI for build, tests, Prisma validation, and container build.
- Add deployment documentation without committing secrets.

### Stage B — Google Cloud foundation
- Create a dedicated Google Cloud project for CARTIVA (separate dev and production projects when ready).
- Enable only required APIs.
- Configure billing budget alerts before provisioning billable resources.
- Create Artifact Registry repository and least-privilege service accounts.
- Choose region after confirming initial customer geography.

### Stage C — First non-production deployment
- Deploy API to Cloud Run with a temporary non-production configuration.
- Connect to a non-production Cloud SQL instance and Memorystore using private networking.
- Run migrations through a controlled deployment step.
- Verify health, auth flows, CORS, rate limiting, logs, and database connectivity.

### Stage D — Production readiness
- Configure custom domain, HTTPS, load balancing/CDN as needed.
- Configure backups, restore test, alerting, scaling limits, and incident procedures.
- Run security review and load tests before inviting real merchants.

## 7. Current repository facts
- Workspace uses pnpm 9.15.2.
- Backend is NestJS 10 with Prisma 6 and PostgreSQL.
- Redis client is ioredis.
- Backend scripts include build, start, test, Prisma generate/migrate/validate.
- Local Docker Compose provides PostgreSQL 16 and Redis 7.
- Backend currently has no Dockerfile at `apps/backend/Dockerfile` or repository root.
- This plan does not create cloud resources, change local environment files, or move any database.

## 8. Operational cautions
- Cloud Run instances are stateless and their writable container filesystem is ephemeral. Persist uploads in Cloud Storage, never inside the container.
- Cloud Run scale-to-zero can introduce cold starts; choose minimum instances only when latency requirements justify the ongoing cost.
- Cloud SQL and Memorystore have independent costs even if Cloud Run usage is low.
- Keep API, Cloud SQL, Memorystore, and Cloud Storage region choices deliberate. Do not assume the Cloud Run free tier makes the complete platform free.
- Never paste service-account keys, database passwords, JWT secrets, or access tokens into chat or commit them to Git.