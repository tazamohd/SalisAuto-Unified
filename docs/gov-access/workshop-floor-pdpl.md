# Workshop floor (CC-10): open PDPL questions

Register row: G-07 (PDPL / SDAIA). None of this has been confirmed with counsel or with SDAIA.

## What was built

- **Waiting-room board**: `GET /public/waiting-room/:token` (`server/src/routes/public-waiting-room.ts`), rendered by `app/src/screens/public/WaitingRoomBoard.tsx`. It shows job codes with their stage, and queue ticket numbers with their status. No name, phone, plate or vehicle label. The response is parsed through `waitingRoomBoard` (`packages/contract/src/entities/workshop-floor.ts`), which is `.strict()`, so an extra field fails the request. `server/tests/workshop-floor.test.ts` checks every personal value in the branch against the response body.
- **Display links** are bearer tokens. Only their SHA-256 is stored (`waiting_room_displays.token_hash`), they can be revoked at any time, and a revoked link returns the same 404 as an unknown one.
- **Reception queue** (`reception_queue_entries`) stores a walk-in's name, and optionally their phone, plate and vehicle, for the counter's own use. Staff-only by RLS; customers, technicians and suppliers read none of it.

## Open questions for counsel

1. **Is a job code personal data on a public screen?** A job code (for example `A3F8B2C1`) is random and names nobody, but the customer holding the job card can tie it to themselves. The board treats it as non-personal. Is that acceptable, or should the board show only part of the code?
2. **Retention of queue entries.** A queue entry is kept indefinitely today, like appointments. How long may a walk-in's name and phone be kept after the visit, and should they be erased or anonymised once the ticket is served or left?
3. **Notice in the lobby.** Does a waiting-room board that shows ticket numbers and job codes need a privacy notice displayed nearby, and in which languages?
4. **Erasure.** The data-subject erasure work (G-07, `docs/pdpl-erasure-plan.md`, PLANNED) should include `reception_queue_entries` (customer_name, phone, plate, vehicle_label). Confirm that a queue entry linked to a job card is erased together with the customer's other records.

**Update, 2026-10-24 (merge onto main).** Questions 2 and 4 now have a mechanism, not an answer: the `reception_queue_contact` retention data class covers `reception_queue_entries`. A tenant can set a retention policy on it, and a subject erasure clears `customer_name`, `phone`, `plate` and `reason` for entries linked by `customer_id`. Still open for counsel: the retention period itself; whether `vehicle_label` (kept, as on a booking) should also be cleared; and that a walk-in entered by name alone has no `customer_id`, so a subject request cannot find it and only the retention clock reaches it.
