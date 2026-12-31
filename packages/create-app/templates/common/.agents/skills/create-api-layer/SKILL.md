---
name: create-api-layer
description: Add a typed API domain in src/lib/api with Axios, Zod, and focused transport tests.
---

# API domain

Read `API_CONVENTION.md` and the application’s `docs/api.md`. Confirm the service URL, authentication boundary and expected response. Do not infer a production endpoint from a design.

Use the [catalog example](examples/catalog.ts) as a starting point. Create `src/lib/api/<domain>/`, keep transport configuration local, and export the methods and public types through `index.ts`. Split the transport, schemas and methods when the domain grows. Validate untrusted responses before handing them to components.

Thread the caller’s cancellation signal through the request. Cover valid and invalid payloads, cancellation, and HTTP failures with Vitest. For repeated cached reads, place TanStack Query options in the domain and include all request inputs in the query key. Keep request-specific server data isolated.
