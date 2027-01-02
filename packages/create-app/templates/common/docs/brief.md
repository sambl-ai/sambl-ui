# Project brief

Start with one task a person should be able to finish in the browser. Give the agent a short description, an existing spec or a failing example. These sections are prompts. Skip any that would leave the first implementation unchanged.

> Use project-intake. Festival staff need to find a booking by ticket code and admit the guest once. Start with synthetic bookings on one device. Show how to recover from a mistyped code. Leave live ticketing for later.

<!-- single -->
The [project-intake skill](../.agents/skills/project-intake/SKILL.md) includes a worked example and the Sambl design handoff.
<!-- /single -->
<!-- monorepo -->
The [project-intake skill](../../../.agents/skills/project-intake/SKILL.md) includes a worked example and the Sambl design handoff.
<!-- /monorepo -->
Use [the decision template](product.template.md) for a new `docs/product.md`. Update the existing record in place on subsequent visits. Preserve earlier choices and keep open questions separate from confirmed requirements.

## 1. User and outcome

Who is doing what, in which situation, and how will they recognize success? Name a first observable result or a measurable target the owner has supplied.

## 2. First working flow

Identify the entry point, the main action and the visible result. Choose a realistic example and one failure the user can recover from. Say what stays outside this iteration.

## 3. Data and authority

Name the data source, who may read or change it, and what persists after refresh. Distinguish test fixtures from live integrations. Keep secrets and personal data out of the brief.

## 4. Rules that affect behavior

Document only relevant validation, state transitions, retries, permissions or duplicate actions. Identify which rules the server must enforce before a live release.

## 5. Design evidence

Choose an existing project design, the Sambl defaults or an approved contract. Record its source and revision when available. Mention any device, language, accessibility or visual constraint that changes the flow. Use Figma only when authorized.

## 6. Decisions to revisit

Separate confirmed choices from reversible assumptions. For each important unknown, describe its impact and when it must be resolved. Add a [feature note](features/README.md) only if a flow needs its own plan.

## 7. Delivery criteria

Write checks a second person can repeat. Give the starting state, action and expected result for success and recovery. Include a keyboard path and any critical viewport. Record what was actually tested, what remains unverified and the next useful change.
