---
name: project-intake
description: Turn a product idea or change of direction into one testable flow and a durable decision record in docs/product.md.
---

# Project intake

Read the request, `AGENTS.md`, [the brief](../../../{{appPath}}docs/brief.md), any existing `docs/product.md` and relevant implementation before asking questions. Application paths below are relative to the app directory.

1. Identify the user, task, first visible success, recovery path and exclusions. Reuse answers from the request, existing code and prior decisions. Surface conflicts that would change the result.
2. Ask only about missing choices that change scope, data access, permissions or the next user interaction. Offer a concrete recommendation with its trade-off when useful. Mark reversible defaults as assumptions. Continue authorized work when enough is known.
3. Start a new record from [the decision template](../../../{{appPath}}docs/product.template.md) or update the existing record in place. Separate confirmed, assumed and open items. Keep private data and credentials out. See [festival check-in](examples/festival-check-in.md) for an example.
4. For UI work, follow the [design handoff](references/sambl-design-handoff.md). Identify the route, product state, public UI parts and data boundaries. Use [create-feature](../create-feature/SKILL.md) for a flow across layers. Preserve the chosen design and ask before accessing Figma unless already authorized.
5. For an implementation request, build the smallest complete flow. Test the main action, a recovery path, keyboard interaction and any critical screen size. For a planning request, leave the checks pending. Record evidence, limitations and the next action in `docs/product.md` so a fresh session can resume.
