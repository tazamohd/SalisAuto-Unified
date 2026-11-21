# SALIS AUTO — External API Catalogue

Every external integration worth considering, with what it does, what it is
worth to SALIS, and an honest difficulty read.

**Already wired in `server/.env.example`** (do not re-plan these, extend them):
ZATCA Fatoora, Moyasar, Unifonic messaging + WhatsApp, S3-compatible storage,
SMTP, an OBD bridge (`OBD_TRANSPORT`), a vision QC model (`VISION_QC_*`), a
payment tokeniser, and Anthropic (`ANTHROPIC_API_KEY`, `AI_MODEL`).

**Difficulty scale**

| | Meaning |
|---|---------|
| **Easy** | Self-serve signup, API key in minutes. |
| **Medium** | Commercial contract, days-to-weeks, maybe a minimum spend. |
| **Hard** | Licensing, eligibility review, or a partnership that must be earned. |

**A warning carried over from the accounts register:** most Saudi government
platforms have **no public API**. Qiwa in particular does not — flagged by the
project owner. Where there is no API, the right design is a manual field with an
expiry and a local business rule, not a sync. Do not let this catalogue tempt
you into planning feeds that do not exist.

---

## Tier A — The integrations that define the product

These four are where SALIS either wins or stays a prettier spreadsheet.

### 1. ZATCA Fatoora — E-invoicing clearance & reporting
- **Difficulty:** Medium (sandbox is easy; production onboarding per tenant is
  the work) · **Status: already implemented** (`server/src/zatca`)
- **What it does:** signs, clears (B2B) or reports (B2C) every tax invoice,
  returning the cleared XML and QR.
- **Value to SALIS:** this is not a feature, it is **permission to operate**. A
  Saudi workshop that cannot issue a compliant e-invoice cannot legally bill.
  Most of your small-garage competition is still doing this by hand or via a
  separate bolt-on tool. Having it native, per-tenant, and automatic is your
  single strongest switching argument.
- **Watch:** per-tenant CSID lifecycle, key rotation, clearance failure
  handling. An invoice that fails clearance must not silently become a sale.

### 2. Elm — Yakeen (يقين) vehicle & identity verification
- **Difficulty:** Hard (licensed provider, commercial agreement, consent model)
- **What it does:** Elm is the state-owned digital services company that resells
  MOI/Absher data commercially. Yakeen covers identity verification and vehicle
  registration lookup — plate or sequence number to vehicle make, model, year,
  and owner.
- **Value to SALIS: the highest of any optional integration.** Consider check-in
  today: a service advisor types the plate, make, model, year, VIN, colour, and
  the customer's name and ID, by hand, with a queue forming. With Yakeen it is
  one field and a confirm. That is 2–3 minutes saved per check-in, the
  elimination of the most common data-entry error class in the whole system
  (wrong model year → wrong parts → wrong job), and the foundation for
  **SALIS Vehicle History** (see the sub-projects register) because your records
  become keyed to a verified vehicle identity rather than a typo.
- **Also unlocks:** verifying that the person approving a repair is the
  registered owner — which is a genuine dispute-prevention mechanism, not a
  nice-to-have.
- **Reality check:** eligibility and pricing are a negotiation, consent is
  mandatory, and this will take months, not days. Start the conversation early
  and design the check-in screen so the manual path always remains.

### 3. Najm / insurer integrations
- **Difficulty:** Hard (comes with the network partnership)
- **What it does:** accident claim references, damage assessment data, approval
  workflow, insurer invoicing.
- **Value to SALIS:** changes your customer acquisition model. Insurance work
  arrives as assigned volume rather than marketing spend. And because insurance
  jobs carry a different lifecycle — assessor gates, supplementaries, excess
  collection, long payment terms — a system that models it properly is worth far
  more to a body shop than a generic job card.
- **Prerequisite:** be an approved network workshop first. The integration is a
  consequence of the relationship, not a substitute for it.

### 4. VIN decoding
- **Difficulty:** Easy to Medium depending on source
- **Options:**
  - **NHTSA vPIC** — free, public, no key. US-market oriented but decodes
    manufacturer, model, year, engine, and body for most global VINs. **Start
    here; it costs nothing.**
  - **Commercial** (Vincario/DataOne/CarMD/AutoDev) — richer trim, options, and
    factory equipment data, which matters for parts accuracy.
  - **OEM-specific** — BMW, Mercedes, Toyota each expose far better build data to
    authorised parties. Hard.
- **Value to SALIS:** VIN → exact trim and engine is what makes parts selection
  correct rather than approximate. Combined with Yakeen (plate → VIN) you get
  plate → exact vehicle specification from a single scan. That pairing is the
  check-in experience worth building the product around.
- **Note:** Gulf-market vehicles sometimes decode imperfectly. Always allow
  manual override.

---

## Tier B — Parts, technical data, and labour times

This tier is where workshop software usually fails. Correct parts and correct
labour times are the two hardest data problems in the aftermarket.

### 5. TecDoc / TecAlliance
- **Difficulty:** Medium–Hard (licensed, genuinely expensive)
- **What it does:** the industry-standard aftermarket parts catalogue —
  vehicle-to-part fitment across hundreds of suppliers, with OE cross-references.
- **Value to SALIS:** this is *the* parts data answer for a multi-brand
  independent workshop. It converts "which brake pad fits this car?" from tribal
  knowledge into a lookup. It also powers cross-selling and reduces the wrong-part
  return rate, which is a direct margin item.
- **Cost warning:** TecDoc licensing is a real line item. Model it against
  wrong-part returns and advisor time before committing.

### 6. TecRMI / Autodata / HaynesPro — repair times and procedures
- **Difficulty:** Medium–Hard (licensed)
- **What it does:** standard labour times per operation per vehicle, plus repair
  procedures, torque specs, wiring diagrams, and service schedules.
- **Value to SALIS: this is the quiet one that matters most for profitability.**
  Your whole labour economics depends on an honest standard time. Without it,
  estimates are guesses, technician efficiency is unmeasurable, and you cannot
  tell a slow job from a hard one. With it, you can quote confidently, measure
  efficiency fairly, and defend an estimate to a customer or an insurer.
- **Also provides:** manufacturer service schedules → automatic, accurate service
  reminders per vehicle rather than a generic 10,000 km rule.

### 7. OEM technical systems (BMW AOS/ETK, Mercedes EPC/WIS, Toyota TIS, VW ErWin, Volvo VIDA)
- **Difficulty:** Hard (per-brand subscription, often per-seat and per-hour)
- **Value to SALIS:** essential if you specialise. If **SALIS Coding & Retrofit**
  (sub-projects register) becomes a line of business, this is non-negotiable —
  you cannot do BMW retrofit coding without BMW's own data.
- **Design note:** keep this behind a per-brand capability flag. Most tenants
  will never have it; specialists will pay for it.

### 8. Partslink24 / local supplier catalogues
- **Difficulty:** Medium
- **What it does:** OEM parts pricing and availability; local distributors
  (Abdul Latif Jameel, Al-Futtaim, Universal Motors, local traders) each have
  their own ordering channel.
- **Value to SALIS:** the real bottleneck in a Saudi workshop is parts
  *availability*, not identification. Even one or two local supplier
  integrations — live stock and an order endpoint — removes a phone call per
  job. Your supplier portal already exists; this feeds it.
- **Pragmatic path:** most local suppliers have no API. A CSV/price-list import
  with a scheduled refresh delivers 80% of the value. Build that first.

### 9. Lubricant and fluid specification data
- **Difficulty:** Easy–Medium
- **What it does:** correct oil grade, capacity, and spec per engine.
- **Value to SALIS:** low glamour, high frequency. An oil service is the most
  common job in any workshop, and the wrong grade is both a comeback and a
  warranty liability. Often bundled inside TecDoc/TecRMI — check before buying
  separately.

---

## Tier C — Payments, finance, and accounting

### 10. Moyasar — card payments
- **Difficulty:** Easy · **Status: already wired** (`MOYASAR_*`)
- **Value:** mada + Visa/Mastercard + Apple Pay acceptance with webhook
  confirmation. Already designed with HMAC webhook verification — good.
- **Alternatives if you need them:** Tap, HyperPay, PayTabs, Checkout.com, Telr.
  No reason to switch unless pricing or settlement terms justify it.

### 11. Tabby / Tamara — Buy Now Pay Later
- **Difficulty:** Easy–Medium
- **What it does:** splits a repair bill into instalments; the provider pays you
  up front and carries the credit risk.
- **Value to SALIS: underrated and specific.** The hardest moment in a workshop
  is the 8,000 SAR estimate the customer cannot pay today. The outcomes are a
  lost job, a partial repair, or a payment plan you finance yourself. BNPL turns
  that into an approved job you get paid for immediately. **This is probably the
  highest revenue-per-engineering-hour integration in this entire document** —
  it directly raises estimate approval rates on exactly the jobs with the best
  margin.
- **Build it into:** the approval screen, next to the estimate total, in Arabic,
  with the monthly figure shown. Not buried in checkout.

### 12. SAMA Open Banking — via Lean Technologies or Tarabut Gateway
- **Difficulty:** Medium
- **What it does:** account information (read transactions) and, increasingly,
  payment initiation, under the SAMA Open Banking Framework.
- **Value to SALIS:** two real wins. (a) **Bank reconciliation** — matching
  incoming transfers to invoices is otherwise manual accounting drudgery, and
  fleet and insurer payments arrive by transfer, not card. (b) **Payment
  initiation** for B2B invoices avoids card fees on large amounts.
- **Why this beats a card gateway for B2B:** a 40,000 SAR fleet invoice should
  never go on a card. The fee alone funds this integration.

### 13. Accounting systems — Qoyod, Wafeq, Zoho Books, Odoo, QuickBooks, Xero
- **Difficulty:** Easy–Medium (most have decent REST APIs)
- **What it does:** pushes invoices, payments, and purchase bills into the
  tenant's general ledger.
- **Value to SALIS:** removes the single most common objection to adopting a new
  workshop system — "my accountant already uses Qoyod." Prioritise **Qoyod and
  Wafeq**: they are Saudi-built, ZATCA-aware, and what the local accountant
  actually uses. Zoho and Odoo cover the larger multi-branch tenants.
- **Design note:** one-way push (SALIS → accounting) is enough and far simpler
  than bidirectional sync. Resist the temptation.

### 14. SIMAH — credit bureau
- **Difficulty:** Hard (membership agreement)
- **Value:** a credit check before granting a fleet customer 60-day terms. Only
  worth it once B2B receivables are large enough to hurt. Not an early
  integration.

---

## Tier D — Messaging, identity, and customer reach

### 15. Unifonic — SMS and WhatsApp
- **Difficulty:** Easy · **Status: already wired** (`MESSAGING_*`, `WHATSAPP_*`)
- **Value:** OTP delivery, approval links, service reminders, in Arabic by
  default (`MESSAGING_DEFAULT_LOCALE=ar`). Saudi-based, which helps for data
  residency.
- **Reminder from the accounts register:** your sender ID must be registered with
  CST or messages get blocked.

### 16. Meta WhatsApp Business Platform (direct Cloud API)
- **Difficulty:** Medium (Business Manager verification needs your CR)
- **What it does:** template messages, two-way conversations, interactive buttons.
- **Value to SALIS:** WhatsApp *is* the customer channel in Saudi Arabia.
  `IDEA.md` says it outright — workshops already use WhatsApp for approvals,
  badly, in a personal chat with no audit trail. Turning that into a structured
  approval with a recorded decision, a timestamp, and the quoted amount attached
  to the job card removes the "I never agreed to that" dispute entirely.
- **Direct vs via Unifonic:** going direct gives you interactive buttons and
  lower per-message cost at volume; Unifonic is simpler and already integrated.
  Start with what you have, go direct when volume justifies it.

### 17. Nafath — national identity login
- **Difficulty:** Hard (licensed relying party)
- **Value:** see the accounts register, item 16. Strong identity on estimate
  approval. Worth pursuing once the customer app has real usage — not before.

### 18. Wathq (واثق) — commercial registry verification
- **Difficulty:** Medium
- **What it does:** verifies a CR number and returns the company's legal status,
  activities, and authorised signatories.
- **Value to SALIS:** onboarding a B2B fleet customer currently means collecting
  documents by hand and trusting them. Wathq turns that into a CR number and a
  verified response — faster onboarding, and real protection against invoicing a
  deregistered company. Pairs directly with the SIMAH credit check.

### 19. Google Maps Platform
- **Difficulty:** Easy
- **What it does:** geocoding, distance matrix, routing.
- **Value to SALIS:** pickup-and-delivery routing, mobile service van dispatch,
  and branch selection by proximity. Also: Saudi national addresses are not
  intuitively mappable, so pairing SPL address data with Maps geocoding is what
  makes a driver actually find the customer.

### 20. Google Business Profile API
- **Difficulty:** Easy
- **What it does:** reads and replies to reviews programmatically.
- **Value to SALIS:** reviews are how an independent workshop gets found. Closing
  a job and automatically inviting a review at the right moment — then surfacing
  new reviews in the dashboard for a reply — is a small integration with a
  direct effect on new customer flow.

---

## Tier E — Vehicle data, telematics, and diagnostics

### 21. OBD bridge
- **Difficulty:** Medium · **Status: scaffolded** (`OBD_TRANSPORT`,
  `OBD_BRIDGE_URL`, `OBD_BRIDGE_TOKEN`)
- **What it does:** reads DTCs, live data, and readiness from a connected
  interface.
- **Value to SALIS:** attaching real fault codes to the job card at check-in,
  before the diagnosis, makes the diagnosis defensible and the estimate
  credible. It also builds a dataset nobody else in the market has: codes paired
  with the repair that actually fixed them. That dataset is what makes an AI
  service advisor genuinely useful rather than decorative.

### 22. Smartcar / High Mobility — connected car APIs
- **Difficulty:** Medium
- **What it does:** with owner consent, reads odometer, fuel/charge level,
  location, and tyre pressure directly from the manufacturer's cloud — no
  hardware.
- **Value to SALIS:** accurate odometer without asking. Mileage is the trigger
  for every service reminder, and customer-reported mileage is always wrong.
  **Caveat:** Gulf-market vehicle coverage is likely thinner than the European
  and US coverage these providers advertise. Verify coverage for the actual
  models you service before building on it.

### 23. Geotab / Wialon / local fleet telematics
- **Difficulty:** Medium
- **What it does:** fleet vehicle data from an existing tracking installation.
- **Value to SALIS:** large Saudi fleets already run tracking. Reading their
  odometer feed lets SALIS schedule preventive maintenance automatically across
  a 300-vehicle fleet. **That is the SALIS Fleet product's core mechanism**, and
  a far stronger pitch than asking a fleet manager to type mileages in.

### 24. Vision QC model
- **Difficulty:** Medium · **Status: scaffolded** (`VISION_QC_*`)
- **Value:** automated damage/condition detection on check-in photos. The
  practical win is **pre-existing damage documentation** — the "that scratch was
  already there" argument, settled by a timestamped photo set at check-in. Also
  feeds the pre-purchase inspection sub-project.

---

## Tier F — Platform and infrastructure

### 25. Anthropic Claude API
- **Difficulty:** Easy · **Status: wired** (`ANTHROPIC_API_KEY`, `AI_MODEL`)
- **Value:** the AI service advisor, parts recommendations, and the chatbot
  already in `app/src/screens/ai/`. Highest-value use is translating a customer's
  plain-Arabic complaint ("there's a noise when I turn") into a structured
  diagnostic starting point, and turning a technician's terse notes into a
  customer-readable explanation.
- **PDPL constraint:** see the accounts register, item 27. `AI_SUB_PROCESSOR_REGION`
  exists for a reason — finish the cross-border transfer basis.

### 26. Cloud with KSA data residency
- **Difficulty:** Medium
- **Options:** AWS Middle East (Bahrain/UAE), Google Cloud Dammam, Oracle Jeddah/
  Riyadh, Alibaba Riyadh, STC Cloud, SITE.
- **Value:** PDPL and the CST cloud framework make in-Kingdom hosting the
  defensible choice, and it is a direct sales argument with government and
  enterprise tenants. A local region is also simply faster for your users.

### 27. Push notifications — FCM + APNs
- **Difficulty:** Easy
- **Value:** the customer app's approval request needs to arrive as a push, not
  an email. Approval latency is the main driver of workshop bay idle time.

### 28. Apple Developer + Google Play
- **Difficulty:** Easy (but Apple requires a D-U-N-S number tied to your CR —
  start early, it takes time)
- **Value:** required to ship the customer app and technician app at all.

### 29. Observability — Sentry, Datadog, or Grafana Cloud
- **Difficulty:** Easy
- **Value:** you have `METRICS_TOKEN` already. For a multi-tenant system where
  one tenant's broken ZATCA onboarding is invisible to every other tenant,
  per-tenant error visibility is operationally essential.

### 30. SaaS subscription billing
- **Difficulty:** Easy–Medium
- **Note:** billing *your tenants* for SALIS is a different problem from
  processing *their customers'* payments. If tenants are all Saudi, Moyasar plus
  your own ZATCA invoicing handles it — use your own product. If you sell beyond
  KSA, add Stripe or Paddle.

---

## Recommended build order

Ranked by value delivered per unit of effort, given what already exists:

| # | Integration | Why now |
|---|-------------|---------|
| 1 | **ZATCA production onboarding** | Already built. Finish it — nothing ships without it. |
| 2 | **NHTSA vPIC VIN decode** | Free, no contract, immediate check-in improvement. |
| 3 | **Tabby / Tamara BNPL** | Easy integration, direct lift in estimate approval rate. |
| 4 | **Qoyod / Wafeq accounting push** | Removes the top adoption objection. |
| 5 | **WhatsApp approvals (via existing Unifonic)** | Channel already wired; just needs the approval flow. |
| 6 | **Google Business Profile reviews** | Trivial effort, direct effect on new customers. |
| 7 | **Supplier price-list import (CSV)** | No API needed; solves the real parts-availability pain. |
| 8 | **Elm Yakeen** | Highest product value, longest lead time — *start the commercial conversation in parallel with items 1–7.* |
| 9 | **TecRMI labour times** | Unlocks honest labour economics. Costly; needs a business case. |
| 10 | **Najm / insurer network** | Transforms revenue mix. Relationship first, API second. |

The pattern: ship the easy wins while the two hard, high-value relationships
(Yakeen and Najm) work their way through procurement. Both take months. Neither
starts itself.
