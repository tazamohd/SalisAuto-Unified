# Inbound telephony / CTI — open questions

Register row: **G-17**. Found by the design-port pre-wave, 2026-11-01.

Not a government dependency. It is recorded here because the refusal reuses
`GovAccessNotConfigured` and because the register is the single list of
"screens we cannot honestly finish until someone grants or buys access".

## What the design asks for

`project/workshop-flow/CallScreen.dc.html` is titled **"Incoming call"**. It
draws a call in progress: who is calling, matched against the customer record,
with a call outcome and notes captured while the call is live. It is one of the
75 screens in the port.

## What exists today

Nothing that could make it ring.

- `call_logs` is a **hand-entered** record. A staff member types what a call
  was about after it happened.
- `server/src/routes/call-center.ts` serves one endpoint,
  `GET /call-center/follow-ups`, a due-date queue over those rows, gated on
  `callcenter:v`.
- There is no dialer, no inbound routing, no call state, no recording and no
  provider anywhere under `server/src/`.

So the screen can be built as a *log entry form* truthfully. It cannot be built
as a screen that pops when the phone rings, and it must not be built to look as
though it does — a static "Incoming call from Ahmed Al-Rashid" with fixture data
is exactly the kind of fake the no-fake gate exists to stop, and the gate cannot
see it because it is a screen, not a string.

## Open questions

1. **Is there a provider at all, or is the call centre a phone on a desk?**
   This decides whether the screen is a live CTI surface or a well-made log
   form. Nobody has said, and the board does not imply a vendor.
2. **Which provider, and does it support screen-pop?** Unifonic is already the
   messaging provider (`server/src/integrations/messaging.ts`), and whether its
   voice product is in scope is unknown. Not guessed.
3. **Inbound identification.** The board matches a caller to a customer. On
   what — the number? Numbers are deliberately **not stored** in the messaging
   ledger (only a SHA-256 and a masked form), so a match needs a decision about
   storing caller numbers, which is a PDPL question as much as a technical one
   and touches **G-07**.
4. **Recording.** If calls are recorded, that is a separate consent and
   retention question: a new `DATA_CLASSES` entry under the retention taxonomy
   (**G-07**, `packages/contract/src/entities/retention.ts`), not a column.
5. **Who answers?** Call state has to reach one browser, not all of them. There
   is no presence or seat model today.

## What the port would look like

`server/src/gov/ports/telephony.ts` (PLANNED), with the registry pattern the
other ports use: a `manual` adapter that is first-class rather than a fallback —
the hand-entered log, which is what the workshop does today — and a reserved,
unregistered provider id so asking for it raises `GovAccessNotConfigured` and
the route answers 503 with bilingual `error.messages.{en,ar}`.

Until then the screen ships as the manual case and says so, the way G-03's
manual document verifier does.
