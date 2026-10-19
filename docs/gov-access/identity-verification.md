# Identity verification — what we still need from the authority

| | |
|---|---|
| Register row | G-01 |
| Port | `IdentityVerifier` — `server/src/gov/ports/identity-verifier.ts` |
| Our shapes | `packages/contract/src/entities/identity-verification.ts` |
| Task | GV-01 (checklist N54) |
| Status | **Port and this document only.** No provider contacted, no credentials held, no specification read. |
| Last updated | 2026-10-19 |

## What exists and what does not

Built: our own port, our own request/result shapes, and this list of questions.

Not built, and deliberately: the `identity_verification_requests` and `..._results` tables, the create/poll/callback routes, the admin screen, and any provider adapter. Those three depend on work that is not in this repository yet — OC-03's PDPL consent register, V5-03's Integration Center rows, and OC-02's PII encryption helper. `REGISTER.md` records that check. Building them now would have meant inventing the shapes of all three, and the table that stores a national ID is the worst possible place to guess.

So nothing calls this port today. No adapter is registered. **No code path in this repository can mark a person verified** — the result parser refuses a `verified` without a provider's reference and answer time, so that holds by construction rather than by anyone remembering.

## Our side of the boundary, as designed

What this product asks:

- **Who** — a customer, driver or employee row; the name we hold; a document type (`national_id`, `iqama`, `passport`) and the number as the person gave it.
- **Why** — one of three purposes: `customer_signup`, `driver_licence_check` (MM-01), `employee_iqama_check` (GL-11). PDPL consent is per purpose, so these are a closed set; a fourth needs its own recorded consent.
- **On whose authority** — a consent id, required and not nullable, resolved against the consent register for the purpose string `identity verification`.

What we expect back: a status (`pending`, `verified`, `failed`, `expired`), the verified name *as the provider returned it*, which document it actually checked, the provider's own reference, and the time it answered. A `failed` must carry a reason; a person cannot appeal an unexplained refusal.

What we will **not** do: treat a sandbox answer as evidence about a real person, store a national ID or iqama unsealed, or render `pending`/`expired` as anything resembling a pass.

### Data we would send, and what that costs

Per check: the document number, the document type, the name we hold, and our own request id. Nothing else — no vehicle, no job history, no payment record. This is the minimum a yes/no identity answer needs, and it is listed here so that a provider asking for more is a decision someone makes knowingly rather than a field that quietly appears in a mapping file.

## Open questions the official specification must answer

Nothing below is guessed. Each is a thing we cannot write code for until an authority or an approved provider tells us. Grouped by what blocks what.

### Blocks choosing a provider at all

1. Which authority or licensed intermediary actually serves each of our three purposes? Nafath, Yakeen and Absher are different things with different audiences; a commercial aggregator may front all of them. Which are available to a private workshop, and under what licence?
2. Is a workshop eligible directly, or only through a licensed intermediary? If an intermediary, does it hold the data-processing relationship with the authority, and what does that make us under PDPL — controller, joint controller, or processor?
3. What is the application process, who signs, and how long does approval take in practice?
4. What does it cost — per check, per month, or per tier — and is there a minimum commitment?

### Blocks writing the adapter

5. Is the API synchronous (answer in the response) or asynchronous (answer by callback)? Our port assumes asynchronous because that is the general case; a synchronous provider fits inside it, but the reverse would not.
6. What is the endpoint, its base URL per environment, and its request/response schema? **This is the one mapping file left.** Nothing in this repository guesses a field name.
7. How is a request authenticated — mTLS client certificate, OAuth 2.0 client credentials, a signed JWT assertion, a static API key? Is there a per-request signature in addition to transport auth?
8. Can the same credentials serve multiple tenants, or does each workshop hold its own? This decides whether the Integration Center row is per organization or global, and it is the question most likely to be discovered too late.
9. What are the error codes, and which mean "not this person" as opposed to "we are down"? Confusing those two is how a system starts failing people for its own outage.

### Blocks the callback route

10. Which header carries the callback signature, and what exactly is signed — raw body, body plus timestamp, a canonical subset? Our port takes raw bytes and raw headers precisely so this can be answered later without reshaping anything.
11. What is the signing algorithm and key, and how is the key rotated? Is there an overlap window where both old and new keys verify?
12. Does each delivery carry a unique id we can de-duplicate on, and is it stable across retries? Our replay protection needs one; `webhook_events` (migration `0065`) already keys deliveries by `(provider, event_id)` and is the table to reuse.
13. What is the retry schedule, and what response does the provider treat as success?
14. What is the acceptable timestamp window for a delivery before we treat it as stale?
15. What callback URL do we register, and can it differ per environment? Our intended shape is one path per provider under the existing API host — we will state the exact URL when we know whether the provider allows more than one.

### Blocks go-live

16. What are the rate limits — per second, per day, per tenant — and what happens at the ceiling: queue, 429, or suspension?
17. What is the sandbox, what test identities does it provide, and is there any case where a sandbox answer could be mistaken for a live one? We treat sandbox answers as non-evidence; we would rather have that confirmed than assumed.
18. What is the data-retention obligation, and the maximum permitted? PDPL minimisation and an authority's audit requirement can pull in opposite directions, and we need the actual numbers.
19. Is there an audit or certification step before production access, and does it require a penetration test or a specific log format?
20. What uptime does the provider commit to, and what is our obligation when they are down — queue and retry, or refuse the sign-up?

## Environment variables

Names only, added to `server/.env.example` with no values, when the adapter is written. None is read today because no adapter exists, and they are listed here so the shape of the eventual configuration is visible:

- `IDENTITY_VERIFICATION_PROVIDER` — `unconfigured` (default), or a provider id once one exists.
- `IDENTITY_VERIFICATION_API_BASE` — per environment.
- `IDENTITY_VERIFICATION_CLIENT_ID`
- `IDENTITY_VERIFICATION_CLIENT_SECRET`
- `IDENTITY_VERIFICATION_CALLBACK_SECRET` — for the signature check in question 11.
- `IDENTITY_VERIFICATION_CALLBACK_URL` — the URL we register, question 15.

The default must leave the integration **unconfigured**: selecting a provider with a credential missing may not fall back to anything, exactly as `server/src/integrations/config.ts` already does for payments and messaging.

## Who else will want this

- **MM-01** — driver record: licence and iqama checks (`driver_licence_check`).
- **GL-11 / GV-03** — employee iqama (`employee_iqama_check`).
- **OC-03** — the data-subject identity check before a PDPL access or erasure request is honoured. Note the circularity: that check needs this port, and this port needs OC-03's consent register. OC-03 should land first.
- **OC-13 / GV-04** — business onboarding needs the *commercial registry* (row G-05), a different authority and a different port. It is not this one.

## Reuse, so the next task does not rebuild it

- `server/src/gov/ports/document-verifier.ts` (GV-02) is the sibling port and the model this one follows.
- `server/src/gov/adapters/registry.ts` is the adapter-selection pattern: ask by id, refuse explicitly when absent.
- `webhook_events` (migration `0065`) is the existing replay-protection primitive — not tenant-owned, deliberately, because a callback arrives before any tenant is known.
- `IDENTITY_VERIFICATION_NOT_CONFIGURED_MESSAGE` holds the bilingual refusal wording, so the 503 and the disabled button cannot drift apart.
