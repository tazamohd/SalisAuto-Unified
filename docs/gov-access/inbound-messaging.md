# Inbound messaging — open questions

Register row: **G-18**. Found by the design-port pre-wave, 2026-11-01.

Not a government dependency; recorded here for the same reason as G-16 and
G-17 — the refusal reuses `GovAccessNotConfigured`, and this is the list of
screens that cannot be honestly finished until access exists.

## What the design asks for

`project/workshop-flow/Inbox.dc.html` draws a **two-way** messages surface:
threads, a filter, and a reply composer ("رسالتك · Message"). It is one of the
75 screens in the port.

## What exists today

Sending works. Receiving does not exist.

`server/src/integrations/messaging.ts` is outbound only — Unifonic as the live
provider, an honest mock, and a refusing default. Its consumers are campaign
dispatch (`routes/crm.ts`), one-time codes (`auth/otp.ts`), and
marketing-automation and appointment reminders. The module has no inbound
path and no webhook handler, and its own doc comment is explicit that a result
is "an acceptance, never a delivery".

So the half of Inbox that sends a message to a customer can be built on what is
there. The half that shows what the customer sent back has nothing behind it.
A thread rendered from fixtures, with replies that appear to have arrived, is a
fake — and a worse one than usual, because it would read as a record of what a
customer said.

## Open questions

1. **Which channels are two-way?** WhatsApp Business supports inbound; SMS
   inbound depends on the number type and the provider's plan. Email is a
   different integration again (`server/src/integrations/email.ts`). The board
   does not say which of them a thread can contain.
2. **Webhook delivery and verification.** An inbound message arrives as a POST
   from the provider. That needs a public endpoint, signature verification, and
   a decision about replay — none of which should be guessed at, and none of
   which exists.
3. **Identity of the sender.** Threads attach to a customer. Numbers are not
   stored today (SHA-256 and a masked form only, by design), so matching an
   inbound message to a customer needs the same storage decision G-17 needs,
   with the same PDPL weight (**G-07**).
4. **Retention.** A customer's own words are personal data. An inbound thread
   is probably its own `DATA_CLASSES` entry under the retention taxonomy
   (**G-07**), with a counsel-confirmed period, not an unbounded table.
5. **Consent direction.** `server/src/notify/customer-preferences.ts` records
   which channels a customer accepts *from us*. Whether an inbound message
   constitutes consent to reply on that channel is a question for counsel.

## What the port would look like

A receiving counterpart to `MessagingTransport`, under
`server/src/gov/ports/` with the registry pattern, so an unconfigured install
raises `GovAccessNotConfigured` and the route answers 503 with bilingual
`error.messages.{en,ar}`. Outbound keeps using `integrations/messaging.ts`; the
two should not be merged, because they fail for different reasons and one works
today.
