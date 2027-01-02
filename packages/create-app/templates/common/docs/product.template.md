# [Product] — [first user outcome]

Copy this template to `docs/product.md` once. Replace the prompts with evidence and remove unused rows.

## First delivery

- Who needs this, in what situation, and what counts as success?
- Where does the flow start, what does the user do, and what changes?
- What is explicitly out of scope?

## Decisions and constraints

| Status | Choice and source | Consequence or revisit point |
| --- | --- | --- |
| Confirmed | User request or existing product decision | Behavior to preserve |
| Assumed | Reversible choice and rationale | What would change it |
| Open | Missing decision and who can resolve it | Work that depends on it |

## Implementation handoff

- Name the route, UI owner, state transitions and recovery path.
- Identify fixtures or live API, persistence, permissions and server guarantees.
- Link the approved design source or use the Sambl defaults. Record any contract revision, verified public components and accessibility constraints.

## Acceptance checks

| Given | When | Then | Evidence or pending check |
| --- | --- | --- | --- |
| Starting state and sample input | Primary action | Visible success | Test or browser step |
| Failure or edge case | Corrective action | Recovery | Test or browser step |

## Resume here

Record the last verified result, any remaining risk and the next concrete action.
