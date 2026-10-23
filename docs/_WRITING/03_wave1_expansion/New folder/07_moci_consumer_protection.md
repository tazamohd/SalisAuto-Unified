# MoCI — Ministry of Commerce: CR Registration, Consumer Protection & Commercial Discipline

**Regulatory authority:** Ministry of Commerce (MoCI); the Saudi Authority for Intellectual Property (SAIP) for IP matters; the Consumer Protection Association as a complementary body
**Primary instruments:** Commercial Law (the Commercial Court Law); E-Commerce Law (Royal Decree M/126 of 7/11/1440H, 2019); Consumer Protection Law (Royal Decree M/24 of 21/4/1438H, 2017); Commercial Registration Law (M/15 of 1416H, as amended); Anti-Concealment Law; Commercial Fraud Law
**Document audience:** Customer-facing product leads, marketing teams, sales engineers responding to consumer-protection RFP items, customer-service leadership, legal counsel
**Related canonical topic:** `_TOPIC_FULL/09_saudi_localization_and_compliance.md`; `_TOPIC_FULL/21_customer_experience_features.md`

---

## Executive Summary

MoCI is the Ministry that registers businesses, polices commercial practice, enforces consumer protection, and supervises e-commerce. Its regulatory perimeter touches SalisAuto at the moment of customer contact: the price the customer sees on a quotation, the disclosure on a warranty, the rules around refunds, the legal force of a digitally-signed authorization, the obligation to display a Commercial Registration (CR) number on every customer-facing artefact, the prohibition on misleading advertising, the right of the consumer to a clear written estimate before work begins. The relevant statutory text is the Commercial Court Law (governing commercial disputes), the E-Commerce Law (governing digital commerce — including the SMS reminder, the WhatsApp quotation, the customer-portal interaction), the Consumer Protection Law (governing the substantive consumer rights), the Commercial Registration Law (governing CR maintenance), and the Anti-Concealment Law (prohibiting using a Saudi CR as a "front" for a non-Saudi unlicensed operator). MoCI also operates the Maroof platform, a business-rating service relevant for any garage operating an online customer-facing channel. This document maps each MoCI obligation to its SalisAuto control point and explains the operational mechanics — what the customer must see, what the garage must keep, what evidence the platform produces in a dispute.

---

## Table of Contents

1. MoCI in Context and the Commercial-Law Regulatory Frame
2. Commercial Registration (CR) Linkage and Maintenance
3. The Consumer Protection Law and Its Application to Garage Services
4. Advertised-Price Discipline and the Quotation Workflow
5. Warranty, Refund, and Return Rules for Repair Services
6. The E-Commerce Law and Digital Customer Interactions
7. Anti-Concealment, Misleading Advertising, and Commercial Fraud
8. The Maroof Platform and Online Reputation
9. Practical Use Cases
10. Related Topics & Cross-References
11. Sources & Further Reading
12. Audiences

---

## 1. MoCI in Context and the Commercial-Law Regulatory Frame

MoCI is the oldest of the Kingdom's commercial regulators. Its mandate covers:

- **Registration** of every commercial entity (the CR).
- **Consumer protection** for goods and services.
- **Commercial-fraud prevention** including counterfeit goods, mis-description, hidden defects.
- **E-commerce regulation** since 2019.
- **Trademarks** (historically; now under SAIP) and other IP-adjacent matters.
- **Bankruptcy** under the Bankruptcy Law (now administered by a specialist commission).
- **Mediation and arbitration** in commercial disputes.

The regulatory texts that matter:

- **Commercial Law** — historical, codifying merchant practices.
- **Commercial Registration Law (M/15 of 1416H)** — what must be registered and how.
- **Companies Law (M/3 of 1437H)** — corporate forms (LLC, JSC, single-person company).
- **E-Commerce Law (M/126 of 1440H, 2019)** — service-provider obligations in digital commerce.
- **Consumer Protection Law (M/24 of 1438H, 2017)** — substantive consumer rights.
- **Anti-Commercial-Concealment Law (M/4 of 1441H, 2020)** — prohibits using a Saudi CR as a front.
- **Commercial Fraud Law (M/19 of 1429H)** — defines and penalizes commercial fraud.

MoCI does not generally license garages directly (that is MoMRAH's function via the municipal license — see `08_momrah_municipal_compliance.md`). MoCI registers the **commercial entity** that owns the garage operation; MoMRAH licenses the **physical operation** at a specific address. The two registrations must consist consistently: same legal name, owner, activity description.

## 2. Commercial Registration (CR) Linkage and Maintenance

Every commercial activity in the Kingdom requires a Commercial Registration. The CR is issued by MoCI via the Ministry's portal (Maroof, the Najiz judicial portal, and the MoCI portal itself together provide the digital channel). The CR carries:

- A 10-digit unique number.
- The legal name of the entity (Arabic primary, English optional).
- The legal form (LLC, sole establishment, branch, etc.).
- The owner(s) / partners.
- The capital.
- The activity codes (ISIC-aligned).
- The CR expiry date (typically 1–5 years; renewable).
- The branch numbers if multi-branch.

SalisAuto tenants must enter their CR at onboarding. The CR is validated against the MoCI portal via the Yakeen verification service (where available) or against the National Address registry as a fallback. The CR drives several downstream behaviors:

- **Invoice header.** Every invoice carries the CR number (a regulatory requirement under MoCI and ZATCA).
- **Activity matching for Nitaqat.** The primary activity code is used to look up the applicable Nitaqat threshold table (see `02_nitaqat_saudization_compliance.md`).
- **Branch records.** Each branch CR (or branch number under a master CR) maps to a SalisAuto branch entity.
- **Expiry alerts.** CR expiry within 60 / 30 / 14 days surfaces in the Compliance Dashboard.
- **Consistency checks.** CR-displayed activity is checked against the operational activity inferred from invoiced services; significant divergence is flagged.

The schema:

```sql
CREATE TABLE commercial_registrations (
  cr_number           VARCHAR(10) PRIMARY KEY,
  garage_id           INTEGER REFERENCES garages(id),
  legal_name_ar       TEXT NOT NULL,
  legal_name_en       TEXT,
  legal_form          VARCHAR(32) NOT NULL,
  capital_sar         NUMERIC(15,2),
  primary_activity_code VARCHAR(8) NOT NULL,
  secondary_activities TEXT[],
  issued_date         DATE NOT NULL,
  expiry_date         DATE NOT NULL,
  status              VARCHAR(16) NOT NULL,  -- ACTIVE, EXPIRED, CANCELLED
  yakeen_verified_at  TIMESTAMPTZ,
  last_synced_at      TIMESTAMPTZ
);
```

## 3. The Consumer Protection Law and Its Application to Garage Services

The Consumer Protection Law of 2017 enumerates rights and obligations. Articles that bear directly on garage operations:

- **Article 3 — The consumer's right to receive the service in conformity with the description.** Translated to garage workflow: the work performed must match the work that was approved on the estimate.
- **Article 4 — The right to clear, accurate information.** Estimates must be itemized and intelligible; parts must be identified.
- **Article 5 — Protection against misleading advertising.** Price displays must be true; "from SAR 99" with mandatory extras is a violation.
- **Article 7 — The right to a written contract** where the service exceeds a defined threshold or the consumer requests it.
- **Article 9 — The right to a receipt** for every payment.
- **Article 10 — The right to compensation** for damage caused by non-conforming service.
- **Article 12 — The right to bring claims** before the consumer protection authorities and the courts.

For the garage business specifically, the practical implications are:

- **Pre-work authorization.** No work proceeds without a customer-approved estimate. SalisAuto's workflow enforces this — the work order cannot transition to "in progress" until the customer authorization is recorded.
- **Itemized estimate.** Every line in the estimate has a description (in Arabic), a part / labor identifier, a quantity, a unit price, and a line total. Aggregate "diagnostic and repair" lines are not acceptable unless preceded by a diagnostic phase.
- **Change-order discipline.** If additional work is required after diagnosis, a supplementary estimate is generated and customer authorization is recaptured. Performing additional work without authorization is a Consumer Protection Law violation.
- **Parts disclosure.** The estimate identifies parts as new OEM, new aftermarket, refurbished, or used; price differential is transparent.
- **Receipt and invoice retention.** Customer receipts are issued at every payment; invoices comply with ZATCA Phase 2 and reference the CR.

## 4. Advertised-Price Discipline and the Quotation Workflow

Article 5 of the Consumer Protection Law and Article 12 of the E-Commerce Law together require that price displays be truthful. SalisAuto's quotation workflow operationalizes this:

- **Online price discipline.** Service-menu prices displayed in the customer portal include VAT and any mandatory fees; any conditional discount is clearly conditioned.
- **Quotation conversion.** A quotation issued by a service advisor includes: itemized lines, VAT-inclusive subtotals, validity period (typically 7 days), terms (deposit policy, work scope, payment terms, warranty terms).
- **Quotation signature.** The customer signs the quotation (digital signature in the portal or e-signature on the tablet) before work proceeds. The signature anchors the contract terms.
- **Change-order workflow.** Any deviation from the approved quotation requires a supplementary quotation and a fresh signature.

The audit log captures every quotation version, signature event, and acceptance act, so that in any dispute the chain of consent is reconstructable.

A misleading-price violation typically arises in advertised promotions: "AC service from SAR 99" where the real price after refrigerant top-up is SAR 280. The MoCI inspectorate periodically tests advertised prices via mystery shopping. SalisAuto's promotion module requires the promotional price to be a real, available, single-SKU price; any "starting from" framing must surface the full price range in the same display.

## 5. Warranty, Refund, and Return Rules for Repair Services

The Consumer Protection Law does not impose a uniform statutory warranty for repair services in the way it does for some goods. Practice and the Civil Transactions Law (and the Sharia-derived principles applied by the commercial courts) imply a duty of workmanlike performance and a remedy for substandard work.

SalisAuto's warranty workflow:

- **Service-write warranty.** Each invoice line carries a warranty term — labor warranty (often 30–90 days), parts warranty (manufacturer-defined). The terms are surfaced to the customer at invoice issuance.
- **Warranty register.** A warranty record is attached to each invoice line; the warranty is searchable by VIN, by customer, by garage, by service item.
- **Claim workflow.** A customer claim opens a warranty case; the case is triaged (covered / not covered); covered claims proceed to remedial work at no charge; declined claims are reasoned in writing.

Refund rules for services are narrower than for goods: pre-payment for services not rendered is refundable on cancellation per the cancellation policy; once services are rendered, the remedy is rectification rather than refund. SalisAuto's cancellation-and-refund workflow:

- **Pre-work cancellation.** Full refund of deposit; cancellation reason captured.
- **Mid-work cancellation by customer.** Pro-rata charge for work and parts consumed; deposit applied; difference refunded.
- **Mid-work cancellation by garage.** Often arising from inability to source parts; pro-rata to actual work; deposit returned.
- **Post-completion dispute.** Routed to the warranty workflow; remedy is rectification or partial refund as agreed.

All cancellation events are logged with reason codes and amounts; the customer receives a written communication.

## 6. The E-Commerce Law and Digital Customer Interactions

The 2019 E-Commerce Law applies to any business that markets or sells goods or services through electronic channels. The Implementing Regulation lists the disclosures that must appear on the service provider's online presence:

- The CR number, address, and contact details.
- A clear price including taxes and fees.
- The total cost of any service before order confirmation.
- Terms of payment, delivery / service execution, cancellation and refund.
- Privacy and personal-data terms.
- A complaint channel.

The law also imposes:

- **Cooling-off period.** Seven days for the consumer to cancel certain online orders (mostly applicable to goods rather than in-person services).
- **Confirmation of receipt.** A confirmation of order receipt must be sent without undue delay.
- **Anti-deception provisions.** Hidden charges, dark patterns, and misleading defaults are prohibited.

SalisAuto's customer portal is designed around these requirements. The portal footer carries the CR, address, and a complaint-channel link. The booking workflow surfaces total price, terms, and a Privacy Notice link. An order confirmation is sent by SMS / email immediately on booking. The Cooling-Off provision is applied to product-like services (e.g., advance-bought maintenance packages) and clearly inapplicable to in-person services already initiated.

## 7. Anti-Concealment, Misleading Advertising, and Commercial Fraud

The 2020 Anti-Commercial-Concealment Law (Tasattur) prohibits using a Saudi CR as a front for an unlicensed operator. The classic pattern — a Saudi national lending his CR to an expatriate to operate a business — attracts criminal penalties on both sides. SalisAuto's design implications:

- **Owner of record consistency.** The named owner on the CR must be the operational decision-maker (the user with Garage Owner role); inconsistencies are flagged.
- **Beneficial-owner disclosure.** Where the operational management is delegated, the delegation arrangement should be documented (e.g., management contract, power of attorney).

The Commercial Fraud Law (M/19 of 1429H) penalizes:

- Selling counterfeit or imitation goods.
- Selling expired goods.
- Misleading consumers as to nature, origin, or quality.
- Manipulating commercial weights, measures, or specifications.

For SalisAuto, the implications:

- **Parts authenticity.** OEM parts vs aftermarket vs counterfeit — the catalogue distinguishes these and the SKU records carry authenticity attributes; counterfeit parts cannot be listed.
- **Workmanship integrity.** Labor lines are billed for work performed; ghost-billing is a fraud violation.
- **Mileage tampering** (a frequent commercial-fraud case) — SalisAuto records the odometer reading at every service visit; any backward movement is flagged and prevented.

## 8. The Maroof Platform and Online Reputation

Maroof is MoCI's business directory and rating platform, oriented toward online businesses. It provides:

- A registered business listing.
- A consumer-review channel.
- Verification of the merchant (CR check, address verification).
- Visibility on whether the merchant accepts complaints.

For SalisAuto-using garages that operate online customer-facing channels, Maroof registration is recommended (often required by partner platforms). SalisAuto's customer-facing settings include a Maroof linkage and surface Maroof ratings on the public profile (where the garage opts in).

## 9. Practical Use Cases

**Use Case 1 — A customer disputes "additional work" charges.**

A customer brings the car for a brake inspection. After the inspection, the technician identifies a leaking shock absorber and replaces it. The customer disputes the additional SAR 850 charge, arguing it was not authorized. SalisAuto's audit log shows that no supplementary estimate was generated; no signature was captured. The garage's position is weak under Article 7 of the Consumer Protection Law. The garage offers the work at cost; the customer accepts. The post-incident review tightens the workflow: the work order cannot include unauthorized lines; the tech tablet enforces the supplementary-estimate flow.

**Use Case 2 — A price advertisement triggers a MoCI inspection.**

The garage advertises "Full Engine Tune-Up: SAR 199" on a banner outside the workshop. A MoCI inspector arrives, asks for a tune-up at the advertised price. The actual price is SAR 199 only for older engine types; modern engines are SAR 350+. SalisAuto's promotion engine had been configured to display "Full Engine Tune-Up: from SAR 199" with the full range; the banner was hand-printed without the qualifier. The garage receives a warning. The promotion engine is updated to require qualifier display in any printed advertising export.

**Use Case 3 — A warranty claim is honored seamlessly.**

A customer returns six weeks after a brake-pad replacement with the brakes squealing. The warranty record on the invoice line shows 90 days labor warranty. The garage takes the case; the tech identifies a manufacturing defect in the pad; the warranty is honored; new pads are installed at no charge; the customer is satisfied. The warranty case closes; the garage opens a supplier-warranty claim against the parts wholesaler for the defective batch.

**Use Case 4 — A CR expiry blocks invoicing.**

The CR expiry date is 14 days away. The Compliance Dashboard shows the alert. The garage owner attempts to renew via the MoCI portal but discovers an outstanding ZATCA flag (a missed VAT filing) that blocks renewal. The dashboard had also surfaced the ZATCA issue. The owner closes the VAT filing within 3 days; the ZATCA flag clears; the CR renewal is processed in 2 days. Without the integrated compliance dashboard, the CR expiry could have lapsed, preventing invoicing.

**Use Case 5 — Anti-Concealment risk.**

A SalisAuto support agent observes that the day-to-day management of a garage account is conducted by a user whose National ID does not match the CR owner. The agent escalates. Compliance reviews and confirms that a written power-of-attorney exists from the CR owner to the operational manager, properly notarized. The arrangement is acceptable; the documentation is filed; the case closes. Without the check, the garage could have inadvertently fallen into Tasattur territory.

## 10. Related Topics & Cross-References

**Within this theme:**
- `02_nitaqat_saudization_compliance.md` — CR primary activity code feeds Nitaqat threshold lookup.
- `05_sama_central_bank_requirements.md` — consumer protection overlaps with BNPL dispute handling.
- `08_momrah_municipal_compliance.md` — CR + municipal license consistency.

**Canonical topic files:**
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — primary compliance reference.
- `_TOPIC_FULL/21_customer_experience_features.md` — customer portal, quotation, warranty.
- `_TOPIC_FULL/15_core_service_operations_workflows.md` — work order workflow.

**Sources in `_ORGANIZED/`:**
- `security_compliance/compliance_flows_and_guide.md` — CR and consumer-rights sections.
- `business/market_audience_and_competition.md`.

## 11. Sources & Further Reading

- **Commercial Court Law.**
- **E-Commerce Law** — Royal Decree M/126 of 7/11/1440H (2019); Implementing Regulation.
- **Consumer Protection Law** — Royal Decree M/24 of 21/4/1438H (2017).
- **Commercial Registration Law** — M/15 of 1416H, as amended.
- **Companies Law** — M/3 of 1437H.
- **Anti-Commercial-Concealment Law** — M/4 of 1441H (2020).
- **Commercial Fraud Law** — M/19 of 1429H.
- **MoCI Portal** documentation, mc.gov.sa.
- **Maroof Platform** — maroof.sa.
- **SAIP** for trademark and IP — saip.gov.sa.
- SalisAuto internal: `09_saudi_localization_and_compliance.md`, `21_customer_experience_features.md`.

## 12. Audiences

- **Customer-experience product leads.**
- **Marketing teams** responsible for pricing and promotion communications.
- **Customer-service leadership** managing dispute workflows.
- **Compliance officers** maintaining CR and consumer-rights posture.
- **Legal counsel** drafting terms, warranties, refund policies.
- **Sales engineers** answering consumer-protection RFP items.
- **Operations managers** at multi-branch chains coordinating CR maintenance.
- **External counsel** in commercial-dispute representation.
