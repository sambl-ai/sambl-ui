---
name: project-intake
description: Run the first product briefing, record choices in docs/product.md, and choose the first Sambl feature.
---

## When to use

Use for a new product, a major change of direction, or an incomplete first brief. Read [the brief](../../../{{appPath}}docs/brief.md), `AGENTS.md`, and any existing `docs/product.md` before asking questions. On return, summarize recorded decisions and ask only about gaps or requested changes. Preserve decisions already made by the owner.

## First choices

When the product is open-ended, ask about five choices before planning the first feature:

1. Product mode: what product and users are we serving?
2. Interface direction: what must the first screen help users do?
3. Visual style: what tone and density fit that task?
4. Color scheme: what palette and brand assets should guide the UI?
5. MVP depth: how functional must the first iteration be?

Use concise, contextual options when a choice is missing. Where useful, offer three materially different options, recommend one, and accept a custom answer. Base options on the audience, domain, risk, device context, and stated constraints. Ask a focused round at a time; do not dump the whole checklist. Use a structured input tool when available, or the same selectable questions in chat. Do not ask again for answers already in the request or product document.

## Guided rounds

Use the seven rounds in the brief. Summarize confirmed choices, assumptions, and unknowns after each round and continue until the first deliverable has enough context.

1. Project shape: purpose, audience, success, first scope, and deployment assumptions.
2. Experience: first screen, hierarchy, responsive needs, visual direction, accessibility, and localization.
3. Roles and permissions: what users can do, authentication, authorization, and privacy.
4. Flows and features: outcomes, priorities, loading, empty, error, and success states.
5. Data and API: external systems, endpoints, request and response boundaries, cache, and mock data.
6. Business logic: entities, validation, transitions, calculations, locale, time, currency, and limits.
7. Delivery: observable acceptance criteria, tests, browser and axe checks, rollout, and risks.

Do not silently invent requirements. Do not begin detailed feature implementation before the key product, interface, and scope choices are known. Continue authorized work when the decisions needed for that work are clear.

## Sambl design handoff

Read [the Sambl design handoff](references/sambl-design-handoff.md) before choosing a contract or working with Figma. The default config works without a project contract. If one is supplied, use the framework integration and project CLI to generate the project config and types. Ask whether to use Figma only when it affects the current deliverable and the owner has not already decided. An explicit yes is required before accessing Figma. If declined or deferred, use the reproducible no-Figma route with the default or imported contract; do not require local-only assets.

## Output contract

Use `docs/product.template.md` to create `docs/product.md` with the product summary, users and permissions, goals and exclusions, design direction, prioritized flows, API boundaries, business rules, constraints, acceptance checks, assumptions, and first implementation step. Add a concise note under `docs/features/` if a flow needs its own plan. Keep secrets and private user data out of committed files.

After the first implementation, offer three to five relevant next options for immediate polish, product depth, technical depth, design depth, and validation. Use matching component, route, API, and independent-review skills as work progresses. The brief is a durable product record, not a routine approval gate.
