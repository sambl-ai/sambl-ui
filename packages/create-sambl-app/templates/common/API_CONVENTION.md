# API layer conventions

Create a domain in `src/lib/api/<domain>/` when the product needs remote data. Put Axios configuration in `<domain>.api-client.ts`, request functions in `methods/`, and public exports in `index.ts`. Keep schema parsing, error translation, and cancellation outside visual components. Avoid `*.client.ts` for modules shared with a server.

Use Zod to validate untrusted payloads. Pass an `AbortSignal` through cancellable requests. Keep credentials and environment-specific endpoints in the appropriate server boundary. Share a transport only when the domains use the same base URL and authentication policy. Keep request-specific authorization out of shared server state.

If the app needs TanStack Query, colocate query keys and options with their API domain. Keep server caches request-scoped. Test request construction, response parsing, error paths and cancellation in focused tests using an isolated transport. Record project-specific contracts in `docs/api.md`.
