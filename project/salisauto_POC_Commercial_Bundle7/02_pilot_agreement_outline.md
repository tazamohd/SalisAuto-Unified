# Pilot Agreement Outline

| | |
|---|---|
| **Audience** | Legal reviewer, GTM lead (signs customer contracts up to SAR 100K), account executives; shared with the prospect's signatory |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_poc_proposal_template.md`, `03_poc_success_criteria_and_scorecard.md`, `04_commercial_offer_and_pricing_sheet.md`, `../salisauto_Legal_Compliance_Bundle17/05_contract_and_policy_templates_index.md` |

## Summary

This outline lists every clause the SALIS AUTO pilot agreement needs, what each clause must say, and where it inherits from the standard contract library (MSA, order form, DPA, SLA). It is not the agreement itself; the signed template lives in the contract library maintained under the corporate legal manual. Use this outline to review a draft, to explain the agreement to a prospect, or to brief a lawyer when the template is refreshed. Saudi law and jurisdiction apply throughout.

## 1. Where the pilot agreement sits in the contract stack

| Document | Purpose | Used at |
|---|---|---|
| Pilot agreement | Short-form terms for a 30-day (or agreed) evaluation with a paid fee | Pilot start |
| Master Services Agreement (MSA) | Full commercial terms for the subscription | Conversion |
| Order form | Tier, users, branches, term, price | Conversion and every expansion |
| Data Processing Addendum (DPA) | PDPL-compliant data processing terms | Signed with the pilot agreement, carried into the MSA |
| Service Level Agreement (SLA) | Uptime, response times, service credits per tier | Conversion (pilot SLA is best-effort, see clause 7) |

The pilot agreement should state that on conversion the MSA, order form, DPA, and SLA replace it, and that data, configuration, and users carry over without re-migration.

## 2. Clause-by-clause outline

### Clause 1 — Parties and definitions
- SALIS AUTO legal entity (registered in the Kingdom of Saudi Arabia) and the customer's Commercial Registration details.
- Definitions: Platform, Tenant, Pilot Period, Pilot Users, Customer Data, Success Criteria (by reference to the scorecard annex), Conversion.

### Clause 2 — Pilot scope
- One branch unless stated; named user cap; modules in scope as listed in the proposal.
- Statement that the platform is provided as a multi-tenant SaaS with tenant isolation by garage identifier at storage, API, session, and database layers.
- Anything custom (integrations, white-label, hardware) is expressly out of scope.

### Clause 3 — Term
- Pilot Period: 30 days from tenant provisioning (the sales plan's standard); enterprise pilots may run longer by written agreement.
- One extension of up to 30 days by mutual email confirmation, at the same fee.
- Automatic end at expiry unless converted; no silent auto-renewal into a subscription.

### Clause 4 — Fees and payment
- Pilot fee stated as a fixed monthly amount; the reference figure in the sales and launch plans is SAR 199 per month for a discounted entry tier `[to confirm current price]`.
- Credit rule: pilot fees credited against the first annual invoice if the customer converts to an annual term at the readout.
- Payment terms: in advance, by bank transfer or card; 15% VAT applies and a ZATCA-compliant tax invoice is issued.
- Extras billed at list: messaging above allowance, additional on-site training days.

### Clause 5 — Customer obligations
- Nominate an executive sponsor, a pilot lead, and an accountant; attend kickoff within 48 hours and the Day-30 readout.
- Supply customer, vehicle, and parts data in the agreed format by the agreed date.
- Provide accurate VAT registration number (TRN, 15 digits) and company details for e-invoicing.
- Use the platform lawfully and only for the customer's own garage operations.

### Clause 6 — SALIS AUTO obligations
- Provision the tenant, configure VAT and TRN, import supplied data, deliver role training, run weekly check-ins.
- Provide support through support@salisauto.app during the pilot at the response targets in clause 7.
- Keep the customer's data isolated, encrypted in transit, and backed up.

### Clause 7 — Service levels during the pilot
- Pilot service is best-effort against the production baseline of 99.9% monthly availability; no service credits accrue during the pilot.
- Support response targets during the pilot: state the tier the customer is evaluating and apply that tier's response times from the SLA (for example Standard: P1 within 8 hours, P2 within 24 hours, P3 and P4 within 3 business days).
- Planned maintenance announced in advance and excluded from availability.

### Clause 8 — Data protection and PDPL
- Incorporate the DPA by reference. Roles: the customer is the data controller for its customers' and employees' personal data; SALIS AUTO is the processor.
- Personal data of Saudi data subjects is hosted in the Kingdom unless otherwise agreed in writing `[to confirm hosting region for the pilot tenant]`.
- Breach notification to the customer without undue delay, consistent with the 72-hour SDAIA notification obligation.
- Sub-processors (cloud hosting, messaging, payments, AI provider) listed in the DPA annex.

### Clause 9 — Confidentiality
- Mutual; covers pricing, the customer's business data, and any non-public product information shown during the pilot.
- Survives termination for the period stated in the standard NDA (typically 3 years) `[to confirm]`.

### Clause 10 — Intellectual property
- SALIS AUTO retains all rights in the platform; the customer retains all rights in Customer Data.
- Feedback licence: the customer grants a royalty-free licence to use suggestions; no IP assignment to the customer (a veto criterion in the tender library).

### Clause 11 — Success criteria and readout
- Annex A is the agreed scorecard from `03_poc_success_criteria_and_scorecard.md`.
- Both parties meet on or before Day 30; the outcome (renew, upgrade, part ways) is minuted and emailed within 2 business days.
- Success criteria are for decision support; failing a criterion does not by itself create a refund right.

### Clause 12 — Conversion
- On conversion the parties sign the order form and MSA; the pilot tenant becomes the production tenant.
- Conversion pricing is the list price for the chosen tier unless an approved exception is recorded on the order form.
- Reference rights: the customer may be asked to act as a reference or case study under a separate consent, never as a condition of pricing.

### Clause 13 — Termination
- Either party may end the pilot on 7 days' written notice; fees for the current month are not refunded.
- Immediate termination for material breach or unlawful use.
- Effect: platform access ends; data export and deletion per clause 14.

### Clause 14 — Data return and deletion
- Export of all Customer Data in CSV or JSON within 10 business days of pilot end without conversion.
- Deletion of the tenant within 30 days after export confirmation, subject to legal retention of tax invoices (ZATCA archive) which SALIS AUTO retains as required by law.

### Clause 15 — Liability
- Liability cap aligned to the fees paid under the pilot agreement; exclusion of indirect and consequential loss.
- Carve-outs for confidentiality breach, data-protection breach, and wilful misconduct per the MSA standard.
- No unlimited indemnities (a tender-library veto criterion).

### Clause 16 — Governing law and disputes
- Laws of the Kingdom of Saudi Arabia; courts or arbitration seat in Riyadh `[to confirm seat]`.
- Escalation first to the executive sponsors for 15 days before formal proceedings.

### Clause 17 — Signatures
- Signing authority on the SALIS AUTO side: GTM lead for customer contracts up to SAR 100K, CEO above that.
- Electronic signature accepted; executed copy archived in the contract lifecycle system.

## 3. Review checklist before sending

- [ ] Pilot fee, credit rule, and messaging allowance match the proposal.
- [ ] Tier being evaluated is named, so the support response targets are unambiguous.
- [ ] DPA attached and sub-processor list current.
- [ ] Scorecard annex attached and signed by the pilot lead.
- [ ] No IP assignment, no unlimited indemnity, liability cap present.
- [ ] Saudi law and jurisdiction clause present.
- [ ] Signatory on our side matches the signing-authority thresholds.

## 4. Enterprise and public-sector variations

Enterprise, fleet, and government pilots follow the enterprise sales playbook: expect the customer's own paper, a security questionnaire, and procurement through Etimad or Tawreed where relevant. Differences to expect:

| Topic | SMB pilot | Enterprise / public-sector pilot |
|---|---|---|
| Paper | SALIS AUTO template | Customer MSA plus our addenda; legal on call |
| Duration | 30 days | 60 to 90 days, sometimes staged by branch |
| Pricing basis | Flat monthly fee | Scoped per branch, vehicle, or job; annual term default |
| Security | DPA | DPA plus standardised answers on PDPL, NCA-ECC, ISO 27001 alignment, encryption, incident response |
| Liability | Cap at fees paid | Cap aligned to contract value; anything above 3x annual contract value is a no-bid trigger |
| Data residency | Default hosting | Explicit in-Kingdom hosting clause; possible source-code escrow for government |

## Open items

- Current pilot fee and whether the "SAR 199 per month" reference still applies `[to confirm]`.
- Hosting region and sub-processor list for pilot tenants `[to confirm with engineering]`.
- Arbitration seat and confidentiality survival period in the standard templates `[to confirm with legal]`.
