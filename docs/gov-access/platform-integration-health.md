# Platform integration health (Control Room · health group)

Where our code stops: `app/src/data/repository/apis-control-room-health.ts`.
In a live build, `liveHealthGroup().health()` throws `RepositoryError('unsupported')`,
and `Control-Room-Health` shows "This server does not serve platform health yet".
The demo build shows the design's sample lines from
`app/src/data/repository/fixtures-control-room-health.ts`, and nothing else.

The board shows one line per outside link: Fatoora · ZATCA (G-06), WhatsApp
Business and the SMS gateway (outbound messaging, next to G-18), Mada and
Apple Pay (G-16), Najm (G-09), bank statements, and email delivery. **Nothing
here calls any of them.** A line only reports a state that another part of the
platform has already observed.

No new port. The figures should come from what already records them: the
Integration Center's per-entry health (G-02, `server/src/integrations/center/service.ts`,
over the `integrations` and `integration_events` tables, drizzle/0108; there is no
`gov_integrations` table in the schema) and, for ZATCA,
`server/src/zatca/service.ts`.

## Open questions

1. **Aggregation across tenants.** Integration health is recorded per tenant
   under RLS. A platform-wide figure such as "ZATCA rejections 4%, 17 tenants
   affected" is a cross-tenant read. Should it be a stored platform-level
   aggregate written by a job, or a `requirePlatformOperator` read through the
   auth plane? Today `withAuthPlane` is fenced to `src/auth/**`, so the second
   option needs a security decision first.
2. **ZATCA rejection rate.** Which outcome counts as a rejection: a clearance
   or reporting `REJECTED` only, or `REJECTED` plus a timeout that has used up
   its retries? And over what window, so the 3% alert threshold means the same
   thing every day?
3. **Bank statements.** No register row covers bank-statement import yet
   (the BankRecon screen imports a file and calls no bank). Until an adapter
   exists, should the line be removed from the live board?
4. **Najm and payments.** G-09 has no adapter and G-16 has no registered
   provider. Until one exists, should their lines show "not connected" rather
   than a state?
5. **Certificate renewal (`renew_certificate`).** The live action has to go
   through whatever issues the `salis.app` TLS certificate. Which provider is
   that, and is renewal automatic, so that the line only reports it?
