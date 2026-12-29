# ADR 0001: Start with a modular monolith

- Status: Accepted
- Context: Solo developer, medium budget, broad product surface.
- Decision: One NestJS backend with explicit domain modules, PostgreSQL, Redis and background workers.
- Consequences: Lower operational overhead and simpler local development. Module boundaries and event contracts must be maintained so later extraction remains possible.
