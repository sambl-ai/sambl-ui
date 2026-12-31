---
name: independent-review
description: Review a completed change independently for behavior, contracts, regressions, and verification gaps.
---

# Independent review

Use this skill after a change is implemented, before it is delivered. Review the request, acceptance criteria, `AGENTS.md`, relevant conventions, the exact diff, and nearby code. Run focused checks when a claim needs verification. For an interface, inspect the real page and keyboard flow.

Review without editing the implementation. Give each actionable finding a severity, file location, concrete failure, supporting evidence, and the smallest correction. Separate defects from optional improvements. Check that tests exercise observable behavior and that generated files and public imports match project contracts.

If no actionable defects remain, say so and identify any unverified environment or publishing step. The implementing agent addresses findings and reruns affected checks.
