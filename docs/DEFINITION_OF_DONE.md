# CARTIVA — Definition of Done

A feature or phase is not complete because code exists, a branch was pushed, or a build succeeded. Use the gates below and attach evidence in the pull request or relevant project documentation.

## Feature-level gates

1. **Scope:** acceptance criteria and out-of-scope behavior are clear.
2. **Implementation:** happy paths, validation, error paths and edge cases are handled.
3. **Data:** schema changes have reviewed Prisma migrations, constraints and indexes.
4. **Authorization:** every protected operation checks identity, role, permission and tenant/resource ownership on the server.
5. **Testing:** relevant unit, integration and end-to-end tests pass.
6. **Quality:** formatting, static analysis, build and API contract checks pass.
7. **Security:** secrets, logs, uploads, webhooks and untrusted input are reviewed as applicable.
8. **Operations:** logging, metrics, retries, idempotency and failure behavior are addressed where applicable.
9. **Documentation:** API, architecture, database, setup and runbooks are updated where affected.
10. **GitHub:** pull request is reviewed, CI is green, and the change is merged according to repository policy.

## Phase-level gates

A phase can be marked complete only when:

- All required checkboxes in `PHASE_TRACKER.md` are checked.
- Acceptance tests for the phase pass.
- Cross-phase regression tests pass.
- Security and data-isolation implications are reviewed.
- Required documentation and operational notes are current.
- The completion evidence is linked from the phase pull request or release notes.

## Evidence examples

- CI run URL and passing job summary.
- Test command and summary.
- API request/response examples with secrets and personal data removed.
- Migration name and validation result.
- Tenant-isolation negative test results.
- Staging smoke-test report.
- Security review or documented risk acceptance.

## Status meanings

- **Not started:** no verified task is complete.
- **In progress:** at least one task is verified, but not all are complete.
- **Complete:** every required task is checked and phase-level gates are satisfied.
- **Blocked:** work cannot proceed because a dependency or decision is unresolved. Record the blocker in the tracker; do not mark the phase complete.

The generated status report counts checked tasks. Human review remains responsible for ensuring that checks represent valid evidence.
