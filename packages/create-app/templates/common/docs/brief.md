# Project brief

Use this document when turning the neutral starter into a product. The matching `project-intake` skill guides the first conversation. Record choices and open questions in `docs/product.md` so another session can resume from the same context. If the owner has already specified a decision, record it and continue.

## Start with useful choices

Ask short, context-specific questions when important decisions are missing. Offer three distinct options with one recommendation and room for a custom answer. Start with the product mode, interface direction, visual tone and density, color direction, and depth of the first usable version. Base options on the owner's domain, audience, goals, constraints, and examples. Ask only questions that would change the next implementation step.

## 1. Product shape

- Name, one-sentence purpose, primary audience, and secondary users.
- Problem, measurable success criterion, first release scope, and explicit exclusions.
- Deployment target or runtime assumptions when deployment is undecided.

## 2. Experience and design

- Product category, first-screen purpose, information hierarchy, responsive priorities.
- Visual direction, colors, typography, iconography, images, brand assets, and references.
- Accessibility and localization requirements beyond the normal web baseline.
- Existing Sambl contract or default web design. A project contract is optional at the start.
- Whether Figma should be used for the current deliverable, if that choice matters and remains undecided. Do not access Figma when the owner has declined or deferred it.

## 3. Users, roles, and permissions

- Roles and what each may view, create, change, delete, approve, or export.
- Authentication and sessions, server-side authorization, privacy, audit, and retention.

## 4. Core flows and features

- Each feature as a user outcome with its trigger, happy path, loading, empty, error, and completion states.
- Dependencies between features and a note under `docs/features/` for work needing a separate plan.
- Search, uploads, notifications, payments, exports, and realtime needs when relevant.

## 5. Data and API

- External systems, API ownership, endpoints, auth, request and response shapes, and failure modes.
- Server-state caching and invalidation, client-only state, persisted state, and safe local mock data.
- Keep production credentials and private user data out of committed files.

## 6. Business logic

- Domain entities, fields, validation, state transitions, calculations, limits, quotas, and approvals.
- Timezone, currency, locale, formatting, rounding, retry, timeout, and duplicate-submit rules.

## 7. Delivery criteria

- Observable acceptance criteria and a first implementation step verifiable in the browser.
- Unit, component, integration, browser, accessibility, and visual checks relevant to that step.
- Monitoring, analytics, rollout, migration, and compatibility needs when they affect the release.
- Open questions, assumptions, dependencies, and decisions to revisit.

## Record the outcome

Use `docs/product.template.md` to create `docs/product.md`. Include the product summary, users, design direction, first flows, data and API boundaries, security constraints, acceptance criteria, and next action. Create concise notes in `docs/features/` for flows that need their own plan. After the first implementation, offer three to five concrete next options for polish, product depth, technical depth, design depth, and validation as relevant. Continue authorized work after enough context is known. A brief is a durable record, not a reason to pause a clear task.

For Sambl contract setup and optional Figma work, follow [the design handoff](../.agents/skills/project-intake/references/sambl-design-handoff.md).
