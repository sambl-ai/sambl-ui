# Festival check-in — admit a guest once

## First delivery

At the entrance, staff enter a ticket code, check a matching booking and confirm admission. A second lookup must show the existing admission. This demo excludes live ticketing and cross-device synchronization.

## Decisions and constraints

| Status | Choice and source | Consequence or revisit point |
| --- | --- | --- |
| Confirmed | The owner requested synthetic bookings on one device. | Use a fixture with code `AB-2048`. Never send guest data to a tool. |
| Assumed | Keep admissions in memory for the demo. | Reload resets the fixture. Confirm persistence before a pilot. |
| Open | The ticketing team must specify the live check-in operation. | Live admission needs staff authorization and an atomic server-side duplicate check. |

## Implementation handoff

<!-- next -->
Render the desk in `src/app/page.tsx`. Keep interactive state in a client component under `src/components/check-in-desk/`.
<!-- /next -->
<!-- tanstack -->
Render the desk in `src/routes/index.tsx`. Keep interactive state in a component under `src/components/check-in-desk/`.
<!-- /tanstack -->

Use the default Sambl design. Label `Input.Root` “Ticket code” and show the `AA-9999` mask. A code change clears the previous result. Only an exact, eligible match enables the admission action. Keep admission state by booking ID and announce the result to assistive technology.

## Acceptance checks

| Given | When | Then | Evidence or pending check |
| --- | --- | --- | --- |
| Fresh fixture | Type `AB-2048` and activate Admit with the keyboard | One admission is recorded and announced | Pending browser test |
| Incomplete `AB-2` or unknown `ZZ-0000` | Correct the code to `AB-2048` before admission | The hint or error clears and the matching booking becomes eligible | Pending browser test |
| Previously admitted booking | Look up `AB-2048` again or repeat the action | Already admitted appears and the count remains one | Pending state and browser tests |

## Resume here

No checks have run. Start with the duplicate-admission test and a synthetic fixture, then connect the [verified Input example](../references/sambl-design-handoff.md) to the desk. Check keyboard focus and the status message at a narrow viewport.
