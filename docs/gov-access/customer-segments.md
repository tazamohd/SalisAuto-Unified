# Customer segments and marketing consent — open questions (V5-SEG)

**Authority / regime:** PDPL (the Personal Data Protection Law), SDAIA as regulator.
**Register row:** G-07 in `docs/gov-access/REGISTER.md`.
**Source file where our code stops:** `server/src/crm/segments.ts`. Nothing here
calls an authority, opens a socket or needs a credential. It reads customers and
the existing marketing-consent evidence (`marketing_consent_records`,
`customer_notification_preferences`, MM-08) and produces lists. **It sends
nothing**: dispatching a campaign is a separate step with its own provider
boundary (`docs/gov-access/` messaging, `server/src/integrations/messaging.ts`).

## What the code does about consent

- A **member** is whoever matches a segment's filters. Membership is a
  filter over data the workshop already holds about its own customers.
- The **audience** for a channel is the subset the workshop may market to: the
  customer's newest consent record for that channel is a grant, no withdrawal is
  at or after it (a tie counts as withdrawn), and they have not switched
  marketing off on that channel. The export carries only the audience, with the
  address for that channel.
- The audience export needs the export grant (`crm:x`), is capped at 5,000
  recipients, and writes an audit row that records the channel and counts, never
  an address.

## Questions for counsel (not decisions to guess in code)

1. **Is a saved segment "profiling"?** A segment like "no visit in 6 months and
   invoiced for brake work" is a stored classification of identifiable people.
   Does it need to be disclosed in the privacy notice, and does the existing
   `MARKETING_CONSENT_POLICY_VERSION` wording cover being grouped as well as
   being messaged?
2. **Transactional vs marketing.** The code treats every segment use as
   marketing and so requires consent. A reminder that is part of a service the
   customer asked for (an appointment, an inspection due) is transactional under
   MM-08's defaults. Should a segment have a purpose, so a transactional
   reminder can use a segment without marketing consent? Until that is decided,
   the audience is consent-only.
3. **Exported files.** The audience CSV leaves the system as a file on someone's
   device. Is there a retention or handling rule the screen should state
   (delete after use, no forwarding)? The audit trail records who exported which
   channel and how many; it cannot see what happens to the file.
4. **Withdrawal after export.** A customer who withdraws after an export was
   downloaded is still in that file. Is "re-export before every send" the
   expected practice, and should the screen say so next to the export buttons?
5. **Quiet hours and frequency.** Nothing here limits how often or when a
   customer in an audience is contacted. If the regime or the messaging provider
   sets a limit, it belongs in the send step, not in the segment.

## Reuse

Anything that builds a recipient list — campaigns, marketing-automation rules,
appointment reminders — should take it from a segment's audience rather than
query customers and consent itself, so the consent rule stays in
`server/src/crm/segments.ts`.

**Campaign send is wired (2026-10-24).** `POST /crm/campaigns/:id/send` takes an
optional `segmentId` (mutually exclusive with a typed `recipients` list). The
server resolves the segment's audience for the campaign's channel **inside the
send request**, through `audience()` — so a consent withdrawn a minute earlier
is already out, which is the in-system answer to question 4: a campaign send
never replays a stored or exported list. Addresses go from the resolver to the
messaging transport and never pass through the client; the response, the audit
row and the toast carry counts only (`matched` / `consented` / `dispatched`).
An audience of zero consented customers refuses rather than falling back to
members; an audience over the per-send cap (`CAMPAIGN_SEND_RECIPIENTS_MAX`,
100) refuses rather than truncating — batch sending still needs a queued job
this build does not have, and quiet-hours/frequency rules (question 5) remain
undecided and therefore unbuilt. Questions 1–5 above stay open for counsel;
nothing here decides them.
