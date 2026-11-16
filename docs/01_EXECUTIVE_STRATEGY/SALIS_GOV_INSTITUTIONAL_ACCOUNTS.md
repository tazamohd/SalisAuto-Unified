# SALIS AUTO — Government & Institutional Accounts Register

**Jurisdiction:** Kingdom of Saudi Arabia. Derived from the repository itself:
`IDEA.md` ("Saudi automotive aftermarket"), `PAYMENT_CURRENCY=SAR`, and the
ZATCA Phase 2 subsystem in `server/src/zatca`.

**Status of this document:** a planning register, not legal advice. Saudi
licensing requirements, fees, and portal names change often, and my knowledge
has a cutoff. Every Tier 0 and Tier 1 row must be confirmed against the
authority's own portal or with a Saudi corporate lawyer / licensed agent before
you act on it. Nothing here was verified against a live portal.

## The account/API distinction — read this first

An **account** is a portal login a human uses. An **API** is a machine
integration SALIS code can call. **Most Saudi government platforms give you the
first and not the second.** Public APIs for private-sector employers are the
exception, not the rule.

So each row below carries an integration verdict:

| Verdict | Meaning |
|---------|---------|
| **API: yes** | A documented integration exists and SALIS can realistically consume it. |
| **API: via licensed provider** | No direct public API; access is resold through a licensed intermediary (typically Elm). |
| **API: no** | Portal only. Humans log in. Do not design a feature that assumes a feed. |

Where the verdict is **no**, the correct product design is a *manual-entry field
with an expiry date and a reminder* — not a sync. Pretending otherwise is how
you ship a feature that silently never works.

**How to read the tiers**

| Tier | Meaning |
|------|---------|
| **0** | You cannot legally trade without it. Blocks everything else. |
| **1** | Needed to run a workshop and employ people. Blocks operations. |
| **2** | Conditional — only if you do that specific activity. |
| **3** | Growth, protection, and credibility. Not blocking. |

---

## Tier 0 — Legal existence

### 1. Ministry of Commerce — Commercial Registration (CR / السجل التجاري)
- **Portal:** `mc.gov.sa` / Saudi Business Center (`business.sa`)
- **API: via licensed provider** — CR *verification* is available as the Wathq
  service (see the API register). You cannot register a CR by API, but you can
  verify someone else's.
- **What it is:** the company's legal identity. A 10-digit CR number.
- **Why SALIS needs it:** every downstream account (ZATCA, GOSI, bank, payment
  gateway) is keyed to the CR. It is also the field your `organizations` table
  should store per tenant, and the thing a B2B fleet customer will ask you for.
- **Note:** choose the activity (ISIC) codes carefully — "motor vehicle
  maintenance and repair" plus "software publishing / IT services" if SALIS is
  also sold as SaaS. Wrong activity codes block licences later.

### 2. Saudi Business Center (المركز السعودي للأعمال)
- **Portal:** `business.sa`
- **API: no**
- **What it is:** the unified front door that issues/renews the CR and bundles
  the sector licences.
- **Why:** it is where you discover which Tier 1 licences your specific activity
  codes actually trigger. Do this before anything else — it gives you your real
  list rather than a generic one.

### 3. ZATCA — VAT Registration (هيئة الزكاة والضريبة والجمارك)
- **Portal:** `zatca.gov.sa`
- **API: no** (for registration and returns — filing is done in the portal)
- **What it is:** VAT registration number (15 digits) + Zakat file.
- **Why SALIS needs it:** mandatory above the registration threshold, and the
  VAT number is a required field on every tax invoice SALIS issues.
- **Also covers:** Zakat annual filing, and withholding tax if you pay foreign
  suppliers — which you do: TecDoc, Anthropic, AWS.

### 4. ZATCA Fatoora Portal — E-invoicing onboarding (فاتورة)
- **Portal:** `fatoora.zatca.gov.sa`
- **API: YES** — and it is the one genuinely mandatory government API in this
  whole document.
- **What it is:** separate from VAT registration. Where each taxpayer generates
  an OTP, submits a CSR, and receives a **CSID** (Cryptographic Stamp Identity)
  that signs invoices.
- **Why SALIS needs it:** the most code-relevant account here. `server/src/zatca`
  already implements the four environments via `ZATCA_MODE` — `off`, `sandbox`,
  `simulation`, `production`. You need:
  - **Sandbox** credentials now, for development.
  - **Simulation** credentials for pre-production acceptance.
  - **Production** CSID per onboarded organization.
- **Multi-tenant consequence:** SALIS is multi-tenant, so *each garage* onboards
  its own CSID. Your `POST /api/v1/zatca/onboarding/*` routes exist for exactly
  this. SALIS itself also needs one for its own SaaS invoices.
- **Security:** the private key and CSID secret are encrypted with
  `ZATCA_KEY_ENCRYPTION_KEY`. Treat loss of that key as loss of every tenant's
  ability to invoice.

### 5. Saudi Post (SPL) — National Address (العنوان الوطني)
- **Portal:** `splonline.com.sa` / `address.gov.sa`
- **API: yes** — address lookup/validation is commercially available.
- **What it is:** the standardised building-level address (short code + unit).
- **Why:** required on the CR, required on a compliant tax invoice, and required
  by Balady. Also the correct shape for your `addresses` table — Saudi addresses
  are not free-text lines.

### 6. Business bank account + IBAN
- **Where:** any Saudi licensed bank (Al Rajhi, SNB, Riyad, SAB, Alinma…)
- **API: yes, conditionally** — under the SAMA Open Banking Framework, via an
  aggregator (Lean, Tarabut). Not from the bank's retail portal.
- **Why:** needed for salary transfers under WPS, ZATCA refunds, Moyasar
  settlement, and GOSI direct debit. Opening it requires the CR and the national
  address, so it sits after them.

---

## Tier 1 — Operating a workshop and employing people

### 7. Balady — Municipal Licence (رخصة بلدية)
- **Portal:** `balady.gov.sa` (Ministry of Municipal, Rural Affairs & Housing)
- **API: no**
- **What it is:** the premises licence for the actual workshop building.
- **Why:** a garage is a regulated land use. Without it the workshop is illegal
  regardless of the CR. Expect zoning conditions (industrial areas only), oil
  interceptor requirements, and signage rules.
- **Depends on:** Civil Defence approval (below).
- **Product handling:** store licence number + expiry on the branch record, with
  a renewal reminder. Manual field.

### 8. Civil Defence — Fire Safety Licence (الدفاع المدني)
- **Portal:** `998.gov.sa`
- **API: no**
- **What it is:** fire safety certificate for the premises.
- **Why:** a prerequisite for Balady. A workshop stores flammables — fuel, oils,
  solvents, paint — so this is scrutinised. Budget time for a site inspection
  and extinguisher/alarm installation.

### 9. National Center for Environmental Compliance (NCEC / المركز الوطني للرقابة على الالتزام البيئي)
- **Portal:** `ncec.gov.sa`
- **API: no**
- **What it is:** environmental permit for a facility generating hazardous
  waste.
- **Why SALIS needs it:** a workshop produces waste oil, used filters, coolant,
  brake fluid, batteries, and tyres. You need a permit and a contract with a
  licensed hazardous-waste transporter.
- **Product consequence:** record waste oil volumes and disposal manifests per
  job. That is an audit trail the regulator can demand, and no competitor's
  paper job card has it. Pure differentiation, built entirely from your own
  data — no integration needed.

### 10. HRSD / Qiwa (وزارة الموارد البشرية — منصة قوى)
- **Portal:** `qiwa.sa`
- **API: NO.** Qiwa is a portal for private-sector employers. There is no
  public employer-facing API, and SALIS must not be designed as if there were.
  *(Flagged by the project owner; corrected here.)*
- **What it is:** the labour platform. Employment contracts, work permits,
  establishment file, Saudization (Nitaqat) classification, labour disputes.
- **Why SALIS still needs the account:** every technician you hire is contracted
  here. The Nitaqat colour band governs whether you can issue new visas at all —
  existential for a workshop that needs expat technicians. The account is
  mandatory; only the integration is absent.
- **Correct product design, given no API:** on the employee record, hold the
  Qiwa contract reference, the work-permit expiry, and the iqama expiry as
  **manually maintained fields with expiry alerts**. Then enforce the rule that
  actually matters: *an employee whose work permit has lapsed cannot be assigned
  to a job card.* That check is pure local logic and delivers most of the value
  a Qiwa feed would have — without depending on one.
- **Do not build:** automatic contract sync, automatic Nitaqat band display, or
  anything that claims live Qiwa state.

### 11. GOSI — General Organization for Social Insurance (التأمينات الاجتماعية)
- **Portal:** `gosi.gov.sa`
- **API: via licensed provider** — employee/contributor verification is
  obtainable through Elm-type services, usually with consent. Treat as "possible,
  needs a commercial agreement", not as a given.
- **What it is:** social insurance registration for the establishment and every
  employee. Monthly contribution filing.
- **Why:** mandatory. Contribution rates differ for Saudi vs non-Saudi
  employees, which your payroll calculation must model correctly — a real source
  of payroll bugs.

### 12. Mudad — Wage Protection System (مدد / نظام حماية الأجور)
- **Portal:** `mudad.com.sa`
- **API: partial / file-based.** The realistic integration is **generating a
  compliant payroll file**, not a live API. That is the right thing to build.
- **What it is:** the platform that proves you paid salaries on time by matching
  bank transfers to employment contracts.
- **Why:** WPS non-compliance freezes your HRSD services. For a garage running
  on overtime and piece-rate labour this is a genuine risk.
- **Product consequence:** your payroll run should **export** a WPS/Mudad-format
  file. A concrete, sellable feature with no API dependency.

### 13. Absher Business (أبشر أعمال)
- **Portal:** `absher.sa`
- **API: no** (as a portal). Identity/vehicle data is instead reached through
  Elm's Yakeen service — see the API register.
- **What it is:** the MOI business services portal — employee iqama renewals,
  exit/re-entry visas, vehicle services, delegation.
- **Why:** day-to-day administration of expat staff and of any vehicles SALIS
  owns — service vans, recovery truck, courtesy cars.

### 14. Muqeem (مقيم)
- **Portal:** `muqeem.sa`
- **API: via licensed provider** — Muqeem is itself operated by Elm and has
  commercial API offerings for residency services. Confirm scope and eligibility.
- **Why:** only if you employ non-Saudis, which a workshop almost certainly does.

### 15. Chamber of Commerce (الغرفة التجارية)
- **Portal:** your regional chamber (e.g. `riyadhchamber.sa`)
- **API: no**
- **What it is:** mandatory membership tied to the CR; attests documents and
  authorised signatories.
- **Why:** needed to attest contracts, open some bank facilities, and take part
  in tenders.

### 16. Nafath (نفاذ) — National Single Sign-On
- **Portal:** `nafath.sa` (operated via NIC/Absher)
- **API: yes, for licensed relying parties** — onboarding as a service provider
  is a formal process with eligibility criteria. Not a self-serve signup.
- **What it is:** the national digital identity used to log into government
  services, and available as a login method for qualifying private-sector apps.
- **Why SALIS cares:** two reasons. (a) You will use it constantly to access
  every portal above. (b) **As an integration**, Nafath login in the SALIS
  customer app removes the "is this really the registered owner?" problem before
  you let someone approve a 12,000 SAR repair estimate. High value, but gated —
  plan for a qualification process, not an API key.

---

## Tier 2 — Conditional on specific activities

### 17. Najm for Insurance Services (نجم)
- **Portal:** `najm.sa`
- **API: by commercial agreement** — integration exists for network workshops
  and assessors, but it comes with the partnership, not off a public developer
  page.
- **Applies if:** you repair accident-damaged vehicles under insurance cover —
  i.e. almost any serious workshop.
- **What it is:** the accident-reporting and claims-settlement company owned by
  the Saudi insurers. Approved repair networks, damage assessment, claim
  references.
- **Why it matters commercially:** being an approved network workshop changes
  your revenue mix entirely — insurers send you volume instead of you chasing
  retail customers. Arguably the highest-leverage institutional relationship on
  this whole list.
- **Product consequence:** an insurance job has a different lifecycle from a
  retail job — assessor approval gates, supplementary approvals, excess
  collection, insurer invoicing on different payment terms. Your job card state
  machine must model it as a distinct flow.

### 18. Insurance companies directly (Tawuniya, Walaa, Malath, ACIG, Salama…)
- **API: per insurer, by agreement.** Most run their own workshop portal. Expect
  to support several, inconsistently.
- **Applies if:** as above.
- **What it is:** a workshop agreement per insurer, each with its own labour rate
  card, parts discount schedule, and approval portal.
- **Why:** each insurer is effectively a separate account with separate
  credentials and separate rate cards.
- **Product consequence:** **`rate_cards` must be per-payer, not global.** This
  is a schema requirement, and a common and expensive design mistake to discover
  late.

### 19. SAMA — Saudi Central Bank (البنك المركزي السعودي)
- **API: n/a** — it is a regulator, not a service.
- **Applies if:** SALIS holds customer funds, offers repair financing, operates
  a wallet, or does insurance broking.
- **Why flagged:** your env has `PAYMENT_TOKENISER_*` and a customer app wallet.
  **A stored-value wallet is a regulated activity.** If "wallet" means a stored
  balance rather than a stored card token, get legal advice before shipping it.
  Routing through a SAMA-licensed gateway (Moyasar) keeps you out of scope;
  holding balances does not.

### 20. SASO / SABER platform (الهيئة السعودية للمواصفات — منصة سابر)
- **Portal:** `saber.sa`
- **API: yes** — SABER has integration for certificate and shipment flows,
  typically used via a conformity body or customs broker.
- **Applies if:** you import spare parts, tyres, oils, or tools directly.
- **What it is:** product conformity. Regulated imported products need a Product
  Certificate of Conformity (PCoC) and each shipment a Shipment CoC (SCoC).
- **Why:** without SABER certificates the shipment sits at the port. Tyres, brake
  pads, lubricants, and batteries are all regulated.
- **Product consequence:** your parts master should carry the PCoC reference per
  SKU — real differentiation for an importing workshop.

### 21. ZATCA Customs / FASAH (فسح)
- **Portal:** `fasah.sa`
- **API: yes** — FASAH is a single window with broker/trader integration.
- **Applies if:** direct import.
- **What it is:** customs declarations, duties, release.
- **Why:** landed cost of a part = invoice + freight + duty + VAT. If your parts
  costing does not model this, your margin reporting is simply wrong.

### 22. Transport General Authority (TGA / الهيئة العامة للنقل)
- **Portal:** `tga.gov.sa`
- **API: no** (licensing is portal-based)
- **Applies if:** you operate recovery/towing trucks or transport customer
  vehicles.
- **What it is:** operator licence plus a card per vehicle and driver.
- **Why:** towing without it is an enforcement risk, and pickup-and-delivery is a
  service most workshops want to offer.

### 23. Fahes / MVPI — Periodic Vehicle Inspection (الفحص الدوري)
- **API: inspection status is reachable via Elm-type vehicle data**, not from
  Fahes directly. Verify before promising it.
- **Applies if:** you want to operate an inspection lane, or — far more likely —
  to *read* inspection status.
- **Why:** the inspection expiry date is the single best service-reminder trigger
  in the Saudi market. "Your inspection expires in 3 weeks; book your service
  now" is a message with a real deadline behind it.

### 24. MISA — Ministry of Investment (وزارة الاستثمار)
- **API: no**
- **Applies if:** there is any non-Saudi/non-GCC shareholder.
- **What it is:** the foreign investment licence that must precede the CR.
- **Why flagged:** if you ever take foreign VC into SALIS this becomes Tier 0 and
  reshapes your timeline. Plan for it *before* you raise, not during.

### 25. Etimad (اعتماد)
- **Portal:** `etimad.sa`
- **API: limited** — tender data is largely portal-based; treat as manual.
- **Applies if:** you want government fleet maintenance contracts.
- **Why:** government and semi-government fleets (ministries, municipalities,
  Aramco contractors) are large, sticky maintenance contracts. Registration is
  free and the tender feed is useful market intelligence on its own.

---

## Tier 3 — Protection, compliance posture, and growth

### 26. SAIP — Saudi Authority for Intellectual Property (الهيئة السعودية للملكية الفكرية)
- **Portal:** `saip.gov.sa`
- **API: no**
- **What it is:** trademark registration for "SALIS AUTO" / "ساليس" and the logo,
  in the relevant Nice classes — 37 (vehicle repair), 42 (software services),
  9 (software goods), 35 (business services).
- **Why:** you already have a full brand system in `app/public/assets` —
  bilingual logos, an Arabic wordmark. An unregistered mark in a market you
  intend to franchise is a liability. Register the `.sa` domain too.
- **Priority:** higher than its tier suggests. Cheap, and first-to-file matters.
  Start it in parallel with the CR.

### 27. SDAIA / NDMO — Personal Data Protection Law (نظام حماية البيانات الشخصية)
- **Portal:** `sdaia.gov.sa` / `ndmo.gov.sa`
- **API: no**
- **What it is:** Saudi PDPL. SALIS is a **data controller** for its own staff
  and a **data processor** for each tenant garage's customers.
- **Why this is not optional for you specifically:** your env already has
  `ANTHROPIC_API_KEY`, `AI_SUB_PROCESSOR`, and `AI_SUB_PROCESSOR_REGION` — you
  are sending data to a foreign sub-processor today. PDPL restricts cross-border
  transfer. You need:
  - A Record of Processing Activities.
  - A privacy notice in Arabic and English.
  - A Data Processing Agreement with every tenant.
  - A disclosed sub-processor list (Anthropic, your cloud, Moyasar, Unifonic).
  - A lawful transfer basis for the AI calls, or KSA-region inference.
- The existence of `AI_SUB_PROCESSOR_REGION` as a config key suggests someone
  already saw this coming. Finish it.

### 28. NCA — National Cybersecurity Authority (الهيئة الوطنية للأمن السيبراني)
- **Portal:** `nca.gov.sa`
- **API: no**
- **What it is:** the Essential Cybersecurity Controls (ECC) and Cloud
  Cybersecurity Controls (CCC).
- **Why:** not directly binding on a private SME, but **it becomes binding by
  contract** the moment you sell to a government entity, a bank's fleet, or a
  critical-infrastructure operator. An ECC self-assessment is what unblocks
  enterprise deals. Your existing `docs/19_SECURITY` work maps onto it.

### 29. CST — Communications, Space & Technology Commission (هيئة الاتصالات والفضاء والتقنية)
- **Portal:** `cst.gov.sa`
- **API: no** (registration is a filing)
- **What it is:** telecom and cloud regulation. Relevant for **SMS sender ID
  registration** and the Cloud Computing Regulatory Framework.
- **Why:** your `MESSAGING_SENDER_ID` must be a registered alphanumeric sender.
  Unregistered sender IDs get blocked in KSA. Unifonic normally files on your
  behalf, but the registration belongs to your CR — so it is your account.

### 30. Monsha'at — SME Authority (منشآت)
- **Portal:** `monshaat.gov.sa`
- **API: no**
- **What it is:** SME classification certificate, plus access to funding
  programmes, the Kafalah loan guarantee, and the Biban ecosystem.
- **Why:** the SME certificate is a prerequisite for several subsidies and for
  preferential treatment in Etimad tenders. Low effort, real upside.

### 31. HRDF / HADAF — Human Resources Development Fund (هدف)
- **Portal:** `hrdf.org.sa` / `taqat.sa`
- **API: no**
- **What it is:** wage subsidies and training support for hiring Saudi nationals.
- **Why:** it materially changes the economics of hiring Saudi service advisors
  and technicians — which is also what improves your Nitaqat band. A direct lever
  on the constraint described in item 10.

### 32. TVTC — Technical and Vocational Training Corporation (المؤسسة العامة للتدريب التقني والمهني)
- **Portal:** `tvtc.gov.sa`
- **API: no**
- **What it is:** licenses private training institutes and accredits
  qualifications.
- **Why:** a prerequisite if you pursue **SALIS Academy** (see the sub-projects
  register). An accredited technician certification is a defensible asset and a
  recruiting moat.

### 33. SIMAH — Saudi Credit Bureau (سمة)
- **Portal:** `simah.com`
- **API: yes, by membership agreement**
- **Applies if:** you extend credit terms to fleet customers or offer repair
  financing.
- **Why:** a B2B fleet account on 30/60-day terms is an unsecured loan. A credit
  check before setting a limit is the difference between growth and bad debt.
  Your `customers` table should carry a credit limit and a review date.

### 34. Utilities and premises accounts
- **SEC** (`se.com.sa`) — electricity. A workshop with compressors, lifts, and a
  paint booth has a meaningful load profile.
- **NWC** (`nwc.com.sa`) — water. Relevant if you wash vehicles.
- **Ejar** (`ejar.sa`) — the commercial lease must be registered here.
- **Why Ejar specifically:** an unregistered lease will block the municipal
  licence. People get caught by this and lose weeks.

---

## Suggested sequence

```
MISA licence (only if foreign shareholder)
  └─> Commercial Registration (MC / business.sa)
        ├─> National Address (SPL)
        ├─> Chamber of Commerce membership
        ├─> ZATCA VAT registration
        │     └─> Fatoora CSID onboarding  ──> unblocks invoicing in SALIS
        ├─> Business bank account + IBAN
        │     └─> WPS / Mudad payroll file
        ├─> Ejar lease registration
        │     └─> Civil Defence
        │           └─> Balady municipal licence
        │                 └─> NCEC environmental permit ──> workshop can open
        ├─> GOSI establishment file
        ├─> Qiwa establishment file ──> contracts, work permits, Nitaqat
        │     └─> Absher Business / Muqeem
        └─> SAIP trademark  (start in parallel — first-to-file)

Then, as activities begin:
  Najm + per-insurer agreements      (insurance repair revenue)
  SABER + FASAH                      (direct parts import)
  TGA                                (towing / vehicle transport)
  Etimad + Monsha'at                 (government and SME channels)
  SDAIA/PDPL + NCA ECC posture       (enterprise and SaaS sales)
```

---

## What this means for the codebase

Four concrete implications worth acting on:

1. **`organizations` and `branches` need a compliance identity block** — CR
   number, VAT number, national address short code, Balady licence + expiry,
   Civil Defence certificate + expiry, NCEC permit + expiry, Najm network
   status. Several of these print on invoices; all of them expire. **An expiry
   you do not track is an outage you do not see coming.**

2. **Per-payer rate cards.** Item 18 is a schema requirement, not a business
   note.

3. **Design for "no API" as the default.** Only ZATCA Fatoora is a mandatory
   integration. Everything else in Tier 0–1 is either portal-only or reached
   through a licensed reseller. The pattern that works is: a manual field, an
   expiry date, a reminder, and a local business rule that enforces the
   consequence. The Qiwa row is the worked example of this.

4. **PDPL sub-processor disclosure is a product surface**, not a PDF. Tenants
   will ask which third parties touch their customers' data. Build the list into
   the admin settings screen.
