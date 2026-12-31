---
name: create-feature
description: Plan and implement a product flow that spans routes, UI state, and data dependencies.
---

# Product feature

Review the request, existing `docs/product.md`, and relevant notes in `docs/features/`. Ask only about missing decisions that affect the requested flow. Record a feature note when several screens or data boundaries need a shared contract.

1. Name the user outcome, entry point, available actions, and observable success and failure states.
2. Use [create-route-screen](../create-route-screen/SKILL.md) for navigation and route-owned state. Define the smallest reusable product behavior with [create-product-component](../create-product-component/SKILL.md).
3. When the flow depends on an API, follow [create-api-layer](../create-api-layer/SKILL.md) and decide which inputs must be validated. Keep authentication and authorization at the server boundary.
4. Test behavior at the owning layer. Add a browser scenario for the primary flow, a representative recovery path, and keyboard navigation when applicable.

For example, a search flow may put the shareable query in the route, expose a controlled search field in `src/components/`, and pass a cancellation signal to a domain method. Test stale results, clearing the query, and opening a copied URL.
