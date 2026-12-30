# SALIS AUTO — Design Handoff: Fleet · Insurance · Spare Parts

One combined handoff for three approved design canvases. Read this file top to bottom before writing code.

| Canvas | Module | Source |
|---|---|---|
| SALISAUTO FleetCo | Fleet (B2B on-account) | https://claude.ai/artifact/9xpu2Cx2J2YZBsGEUawYg5 |
| SALIS Insur | Insurance claims | https://claude.ai/artifact/MqxpSbN6rkNgDcC9exJMKD |
| SALIS SP — Spare Parts E2E | Spare parts | https://claude.ai/artifact/HygpVXa5CrD2RkR4HjEhxW |

## 1. What's in this bundle

```
HANDOFF.md                 ← this spec (source of truth for behaviour)
CLAUDE.md                  ← short working rules for Claude Code
index.html                 ← gallery: open in a browser to see every screen
design-system/tokens.json  ← SALIS AUTO tokens (source of truth for look)
design-system/tokens.css   ← same tokens as CSS variables, light + dark
flows/                     ← end-to-end flow maps + fleet scenario coverage
screens/{fleet,insurance,parts}/*.html  ← standalone static mockups
source-canvases/           ← original .dc.html + canvas.json, untouched
```

The mockups are **static reference HTML** with inline styles. Treat them as pixel/behaviour references, not code to copy. Rebuild with the project's real component library using the tokens.

All data in the mockups is demo data (Demo Fleet Co., "(مثال)" garages/insurers). Never ship it.

## 2. Product context

SALIS AUTO is a multi-tenant Garage Management System (GMS) for the Saudi/MENA market. These three modules extend the core job-card flow with three payer types:

- **Fleet** — a fleet company pays on account against a monthly statement.
- **Insurance** — an insurer authorizes and pays; the customer pays a deductible.
- **Spare parts** — the parts desk sources non-stock parts from suppliers for any job card.

All three share the same job card, the same stage gates, the same QC, and the same ZATCA invoicing rules.

## 3. Global requirements (all screens)

- **RTL-first, bilingual.** `dir="rtl"`, Arabic primary label, English secondary label beneath in `--muted` caption style. Use logical CSS properties (`margin-inline-start`, `border-inline-start`) everywhere.
- **Numbers, IDs and money** in JetBrains Mono, `dir="ltr"`, Western digits, two decimals, `SAR` prefix where shown. Arabic-Indic digits are used only in decorative step numbers and Hijri dates.
- **Dual dates:** Hijri (Umm al-Qura) + Gregorian. Compute Hijri with a library; do not hand-type it (see §9, issue 3).
- **VAT 15%.** Show subtotal, VAT and total separately on every money summary.
- **Touch target ≥ 44px** on every control. Real `<button>`, `<a>`, `<label>`+`<input>`. Icon-only buttons get `aria-label`.
- **Colour roles:** orange = primary CTA and "needs attention"; blue = done/approved/selected; navy = shell. Text on orange is `--on-orange`, never white. Orange text on white uses `--orange-ink`.
- **Status chips:** pill, 24–28px tall. Neutral `--chip`; positive `--blue-tint`/`--blue-ink`; solid blue for final states; attention `--orange-tint`/`--orange-ink`.
- **Responsive:** desktop screens are fluid (sidebar wraps above content at narrow widths; tables scroll inside their card). Mobile screens are 390-wide.
- **Light and dark themes** via `tokens.css`.

## 4. Shared business rules (non-negotiable)

1. **ZATCA B2B clearance** for every fleet and insurer invoice before it reaches the payer. Deductibles are a separate **B2C** invoice to the customer.
2. **A cleared invoice is never edited.** Every correction is a **credit note**. A ZATCA-*rejected* invoice was never cleared, so it can be fixed and resubmitted.
3. **Stage gates stay on.** A job card can't move to release until: all lines approved by the payer, QC passed, parts issued and matched.
4. **QC = six standard items** (decision D-220): road test, no warning lights, fluid levels, wheel-nut torque, no leaks, clean/no new damage vs check-in photos. Any fail → rework → **full re-check**. Release unlocks only at 6/6.
5. **Rework is never billed.**
6. **Extra work found during repair** always needs a new payer approval (fleet supplement / insurer supplementary), whatever the amount. Only that task pauses; others continue.
7. **AI suggestions are labelled "اقتراح فقط · Suggestion only"** and never auto-applied (supplier pick, missing-photo warning).
8. **Approvals are recorded against the named user**, with timestamp, and kept in an activity log.

## 5. Module A — Fleet (FleetCo)

Flow (FLOW-F): 1 request → 2 check-in → 3 inspection & estimate → 4 fleet approval → 5 parts & repair → 6 QC → 7 on-account release → 8 B2B tax invoice → 9 fleet statement → 10 payment & settlement.

Each fleet company has its own SALIS account (approved by SALIS) and works with many garages from one portal.

| ID | Screen | Actor | Key behaviour |
|---|---|---|---|
| F1 | Fleet portal | Fleet manager | KPIs (in garage, awaiting approval, ready, owed vs limit); vehicles-in-service table filterable by garage; new service request form (vehicle, garage, service type, complaint, date, **PO no.**, driver); cancel allowed **until check-in**; confirm/deny walk-ins. |
| F2 | Fleet approval | Fleet manager | Queue (estimate / supplement / walk-in). **Line-by-line approve**; totals for full vs approved; note to garage; Approve selected / Ask for revision / Reject all; version chips (v1, v2); history timeline. |
| F3 | Fleet statement | Fleet manager | Monthly statement: opening, invoiced, credit notes, payments, balance due; overdue banner; per-invoice **Dispute** with reason (more hours than approved / billed twice / not done); payment (overdue only / full / other; bank transfer, SADAD, mada; reference + receipt). Payments allocate **oldest first** unless chosen. |
| G1 | Fleet check-in | Reception | From fleet request or walk-in; plate, VIN, **PO (mandatory if fleet requires)**, odometer, fuel, driver + ID last 4, complaint; **6 photos required** (front, rear, right, left, dashboard, existing damage). Side panel: fleet account status, credit used, auto-approval limit, PO-required, release mode. Fleet is notified with photos. |
| G2 | Estimate tracking | Service advisor | Timeline draft → sent → revision → v2 → fleet reply → start work; per-line fleet decision; declined lines saved as **recommendation for next visit**; "Start approved work". |
| G3 | Repair & QC | Workshop | Approved lines only; parts/task status; add extra work (sends supplement); 6-item QC with pass/fail + reason; rework log; waiting-for-part card (PO, ETA, fleet notified). |
| G4 | On-account release | Reception | Gate checklist; collector verification (driver name, **fleet pickup code**, different-driver flag); **Issue gate pass on account**. Blocked state with 3 options: ask finance override / take payment now / keep vehicle & notify. |
| X1 | Fleet billing | Finance | KPIs; ZATCA clearance table (rejected → fix & resubmit; cleared → XML/QR); receivables aging (current, 1–30, 31–60) with % of limit; decisions panel: release override, dispute → credit note, incoming bank payment allocation. |

**Fleet rules**
- **Auto-approval limit** per fleet (demo SAR 2,000.00). Estimate ≤ limit → auto-approved and logged as fleet approval. > limit → fleet manager, line by line. Limits are set per user in fleet Users.
- **Walk-in:** if plate is on a fleet register with no request, job card opens as *awaiting fleet confirmation*; no estimate is sent until the fleet confirms. If the fleet declines or the plate isn't registered → treat as retail, pay at release.
- **Release on account** (D-221): no payment at release. Blocked if the invoice would exceed the credit limit **or** the account is on hold/overdue — unless finance approves a one-time override or payment is taken.
- **On gate pass:** create B2B invoice → submit to ZATCA → add to fleet statement → notify fleet.
- Supplement reminder to fleet after **4 h** waiting.
- Overdue statements don't block new bookings; release on account may pause at the credit limit.

Scenario coverage (19 rows) is in `flows/fleet-scenario-coverage.html`. **Two rows are unconfirmed assumptions:** #06 auto-approval limit, #15 different driver with pickup code. Confirm with the product owner before building them as final.

## 6. Module B — Insurance (SALIS Insur)

Flow (FLOW-I), four lanes — Customer app · Garage (GMS) · Insurer portal · Billing:
accident + **Najm report** → check-in, insurance job card → survey, photos, estimate, submit → insurer reviews line by line → **decision** (reject/needs info → revise & resubmit or switch to customer-pay; approve → authorization no.) → job card released → customer pays deductible in app → parts + repair (hidden damage → supplementary review) → 6-point QC, release → customer collects & rates → close job card, raise invoices → ZATCA (B2B insurer, B2C deductible) → receivable on insurer → insurer pays or **short-pays with reason** → remittance advice → reconcile, claim closed.

| ID | Screen | Actor | Key behaviour |
|---|---|---|---|
| I1 | Garage insurance job card | Service advisor | 8-step stepper (intake → settled); claim data (insurer, policy, Najm no., liability %, accident date Hijri+Greg); vehicle & customer; **coverage split** (total, deductible, insurer share); insurer SLA **24 h**; estimate lines with type (part/labour/paint), qty, unit, total, **photo count per line**; note to assessor; AI warning for lines without photo; damage photo gallery; activity log; Save draft / Submit for approval. |
| I2 | Insurer review | Insurer assessor | Queue with SLA countdown and filters (all/new/supplementary); validation chips (policy active, Najm matched, photo count, liability, missing photo); per-line approved amount (editable) + decision (approved / adjusted / rejected) + reason; conditions to garage; totals: requested, approved subtotal, VAT, deductible, **insurer pays**; actions: request surveyor / reject / **approve partially & issue authorization (AUTH-…)**. |
| I3 | Insurer settlement | Garage finance | KPIs: invoiced, received, short-paid, outstanding (oldest age); claim invoices with ZATCA status & payment status (paid / short-paid / overdue / within terms); latest remittance auto-matched to invoices; **short-pay decision: accept → credit note, or dispute**. |
| I4 | Customer claim tracker | Customer | Status card, deductible amount + **Pay now (mada / Apple Pay)**, 6-step progress, bottom tab bar (Home, Bookings, Claims, Account). |

**Insurance rules**
- Insurer pays = approved subtotal + VAT − deductible.
- Repair doesn't start until authorization is issued **and** deductible is paid.
- Short-pay acceptance issues a credit note; original invoice untouched.

## 7. Module C — Spare Parts (SALIS SP)

Flow (FLOW-P), reads right-to-left, lanes Workshop · Parts desk · Supplier (own SALIS portal) · Customer (SALIS app):
01 technician requests parts → **in stock?** yes → reserve → straight to 09 · no → 02 RFQ to suppliers → 03 supplier replies price + ETA → 04 compare & pick → 05 customer approves in app (no → advisor revises estimate) → 06 PO for non-stock parts → 07 supplier delivers + invoice → 08 receive & inspect (GRN) → 09 issue to job card → 10 fit & QC. Returns: R1 unused → stock or supplier; R2 supplier credit note.

| ID | Screen | Actor | Key behaviour |
|---|---|---|---|
| P1 | Parts desk | Storekeeper | Parts request for a job card; 8-step progress; requested parts with part no., qty, on hand, status (reserved / N quotes / supplier chosen), sale price; supplier quote cards (OEM/aftermarket, ETA, price) with **AI suggestion only**; Send to customer for approval. Stock check is automatic on request. |
| P2 | Customer approve parts | Customer | Lines with source (in stock / arrives tomorrow) and price; subtotal, VAT, total; "price valid until end of day"; **keep old parts** checkbox; Approve / Reject-or-modify / Call advisor. |
| P3 | Receive, issue & returns | Storekeeper | GRN against PO; **3-way match PO ↔ GRN ↔ supplier invoice** with mismatch flag; received qty input, inspection result (ok / damaged split), bin location; inspection photos; issue to job card (reserved stock / this receipt / waiting for replacement) with technician; **return to supplier** → expected credit note. |

**Parts rules**
- Reserved stock skips 06–08.
- Damaged-on-arrival → return request → supplier credit note; supplier invoice never edited.
- Quote price validity shown to customer (end of day).

## 8. Shared data model (derived from screens)

Core entities the three modules share — model once, not three times:

- **Tenant / Garage (branch)**, **User** (roles: reception, advisor, technician, storekeeper, finance; external: fleet manager, insurer assessor, supplier, customer).
- **Vehicle** (plate in Arabic + Latin, VIN, make/model/year, odometer).
- **JobCard** (`payer_type`: retail | fleet | insurance; stage; bay; technician; check-in photos).
- **Estimate** → **EstimateVersion** (v1, v2…) → **EstimateLine** (type part/labour/paint, qty, unit, payer decision, approved amount, reason, photos). Supplements are versions flagged `supplementary`.
- **Approval** (who, when, scope: lines, channel: auto / portal / app).
- **QCRound** → 6 **QCItem** results.
- **PartsRequest** → lines → **RFQ** → **SupplierQuote** → **PurchaseOrder** → **GRN** → **Issue** / **Return**.
- **Invoice** (B2B/B2C, ZATCA status: draft / sending / cleared / rejected + reason, XML, QR) → **CreditNote**.
- **FleetAccount** (credit limit, auto-approval limit, PO required, hold flag), **Statement**, **Payment** + **Allocation**, **Dispute**, **ReleaseOverride**.
- **Claim** (insurer, policy, Najm no., liability %, deductible, authorization no., SLA), **Remittance**, **ShortPay**.

## 9. Inconsistencies across the three canvases — resolve before building

1. **ID formats differ.** Fleet uses `JC-26-0418`, `INV-26-1311`; Insurance/Parts use `JC-2026-01482`, `INV-26-004418`, `CLM-2611-0412`. Pick one scheme per document type and apply everywhere.
2. **Three different GMS sidebars.** Fleet garage nav (Reception, Estimates, Job cards, Release…), Insurance nav (Operations desk, Job cards, Insurance claims, Spare parts, Customers & partners, Billing & finance), Parts nav (Workshop / Parts / Finance groups). Build **one** workshop navigation that contains all modules.
3. **Hijri date error in P1:** shows ١٨ جمادى الآخرة ١٤٤٨ for 29 Nov 2026; other screens use ١٩ for 29 Nov. Compute Hijri from a library.
4. **Active-nav style differs:** fleet uses a navy-tint fill with a bright-blue inline-start bar; insurance and parts use a solid blue fill. Choose one.
5. **Title line-height:** fleet titles use 34/44; tokens say 34/40. Follow tokens.
6. **Parts screens are fixed 1440×1024** and mostly Arabic-only. Build them fluid like the others and add English sub-labels.
7. **Parts pricing:** the customer is shown supplier cost (e.g. ABS sensor 460.00 = chosen quote) with no markup. Confirm the parts margin / sale-price rule.
8. **Payer-type terminology:** fleet "release on account" and insurance "release on account" share the same gate; make it one release component with payer-specific checks.

## 10. Suggested build order

1. Design tokens + shared shell (RTL layout, unified nav, chips, buttons, money/ID formatting, Hijri/Gregorian date).
2. Shared job card core: estimate versions & lines, approvals, QC (6 items, rework), release gate, activity log.
3. ZATCA invoice + credit note service (B2B clearance, B2C, rejected → resubmit).
4. Spare parts (P1–P3) — feeds every job card.
5. Fleet (G1–G4, F1–F3, X1).
6. Insurance (I1–I4).

## 11. Acceptance checklist per screen

- Matches the mockup's layout, hierarchy and copy (Arabic + English) using tokens, not hard-coded hex.
- Works RTL at 1440, 1024, 768 and 390 widths; tables scroll inside their card.
- Every number in the mockup that is a derived total is **computed**, not typed (all mockup totals were checked and are internally consistent — use them as test fixtures).
- Every state shown (approved, adjusted, rejected, blocked, overdue, ZATCA rejected, short-paid, damaged on arrival) is reachable and tested.
- Keyboard-navigable; WCAG AA contrast in light and dark.
