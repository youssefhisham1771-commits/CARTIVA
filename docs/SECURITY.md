# Security Baseline — v0.1

- Enforce authentication and server-side authorization on every protected route.
- Resolve tenant membership from trusted identity/session data; reject unscoped tenant queries.
- Add RLS as defense in depth and integration tests for cross-tenant access.
- Hash passwords with a modern password hashing algorithm; never log credentials or tokens.
- Store secrets only in environment/secret manager; `.env` is ignored by Git.
- Validate DTOs and reject unknown fields; use output encoding and safe content rendering.
- Restrict uploads by type, size and content; store outside the application filesystem.
- Verify webhook signatures and use idempotency for payment mutations.
- Apply rate limits, MFA for privileged roles, secure session rotation and audit logs.
- Back up databases and test restoration; define retention and deletion policies.
- AI-generated content is untrusted: schema-validate and moderate; never execute generated code.
- Editor blocks are allow-listed; do not permit arbitrary scripts or unsafe HTML.
- Review privacy, tax, consumer protection and payment regulations for each launch country.
