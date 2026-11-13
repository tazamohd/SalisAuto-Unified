# WhatsApp template review, announcements and ticket conversations (Control Room)

Third-party messaging, not a government API. It is recorded with the gov-access material because the Control Room screens reach the same kind of boundary rows G-16 to G-18 describe: a provider we do not call yet, behind a port we have not written yet.

## Where our code stops today

- **App.** `app/src/data/repository/apis-control-room.ts`, the tickets-group block. The live client answers `RepositoryError('unsupported', …, { status: 501 })` for `whatsappTemplates`, `submitWhatsAppTemplate`, `comms`, `commsAct`, `createAnnouncement`, `setCommsChannel`, `tickets`, `ticket`, `ticketAct`, `replyToTicket` and the rest of the group. The screens (`CRWhatsApp`, `CRComms`, `CRTickets`, `CRTicket` under `app/src/screens/control-room/`) show a "not served yet" state for those reads.
- **Demo build.** The demo store records a template as `pending`, an announcement as `queued` or `scheduled`, and a reply as a line in the conversation. It does not send anything and contacts nobody. The toasts describe only the change in the store.
- **Server.** `server/src/integrations/messaging.ts` sends an already-approved WhatsApp template through Unifonic (`sendWhatsAppTemplate`). It has no way to create a template, submit one for review, read its review state or quality rating, or receive messages (G-18).

## Open questions

1. **Who owns template review.** Do we submit templates to Meta directly (WhatsApp Business Management API on our own WABA), or through Unifonic's console or API? The answer decides which adapter `submitWhatsAppTemplate` sits on. Nobody has confirmed either.
2. **Sender identity.** The design says the sender name is each workshop's own name. Does that mean one WhatsApp Business number per tenant, one shared platform number with a per-tenant display, or tenant-owned numbers? This affects the daily-limit and quality figures `CRWhatsApp` shows under "Account". Today those are demo figures only.
3. **Review states and reasons.** Which states and rejection reasons does the provider report, and in what language? `CrWaStatus` holds `approved | pending | rejected` only. Paused and disabled templates are not modelled.
4. **Category rules.** Which wording turns a utility template into a marketing one, and what opt-in evidence does a marketing template need? This touches MM-08 marketing consent (G-07).
5. **SMS fallback.** "A text message after an hour unread" needs the read receipts G-18 does not have. Who sends the fallback, and is a text message allowed to carry the same content?
6. **Announcements over WhatsApp, e-mail and text.** Should `createAnnouncement` reuse `MessagingTransport` for WhatsApp and text, and which transport handles e-mail? Is a broadcast to 214 tenant owners a template send that needs its own approved template?
7. **Ticket conversations on WhatsApp.** `CRTicket` shows the conversation on the ticket's channel. A reply that reaches the requester on WhatsApp needs inbound messaging (G-18) and, outside the 24-hour window, an approved template. Until then a ticket reply is only a record in our own store.

Nothing here is implemented as a guess: no endpoint, field name or signing scheme has been written.
