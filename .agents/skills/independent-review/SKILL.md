---
name: independent-review
description: Independently review a completed change for observable behavior, public contracts, regressions, and verification gaps.
---

# Independent review

Use this skill when the user requests an independent review or the delivery workflow calls for one. A separate reviewer reads the request, acceptance criteria, repository instructions, relevant contracts, implementation diff, and verification results. Read nearby code to establish how the changed behavior is used. Inspect a running interface and its keyboard flow when the change affects UI. Run a focused check to verify a suspected failure.

Review without editing the implementation. For each actionable finding, report the severity, exact file and location, concrete failure, evidence, and smallest correction. Separate defects from optional improvements. Check that tests exercise observable behavior, generated artifacts reflect their sources, imports use public APIs, and the integrated branch contains the reviewed commits.

If no actionable defect remains, say so and list any verification that could not be completed. The implementation owner addresses findings, then repeats the affected checks.
