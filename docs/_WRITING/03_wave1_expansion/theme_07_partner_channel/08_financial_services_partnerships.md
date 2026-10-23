# Financial Services Partnerships — Tabby, Tamara, and Embedded BNPL

> **Theme 7 sub-topic.** Financial services partnerships embed consumer financing and Buy-Now-Pay-Later (BNPL) into the workshop customer payment flow, materially affecting estimate approval rates and average transaction values on big-ticket repairs. This document codifies the partnership architecture with Tabby and Tamara (the dominant Saudi BNPL providers), the embedded BNPL technical flow, credit decisioning mechanics, settlement and reconciliation, SAMA regulatory considerations, and the customer-experience design that makes BNPL feel like a frictionless payment option rather than a financial product application.

---

## Executive Summary

A meaningful share of workshop revenue gets stranded at the estimate-approval gate when customers face large repair invoices. A SAR 12,000 transmission repair, a SAR 6,500 air-conditioning system overhaul, a SAR 9,000 brake-and-suspension service — these are amounts that customers often cannot pay immediately, even when the repair is necessary. The pre-BNPL workshop response is usually one of three: defer the repair (revenue lost or postponed), offer informal payment terms (cash-flow risk to workshop), or split the work into smaller phases (wasted labour, customer inconvenience). BNPL providers — Tabby and Tamara in the Saudi market — solve this commercial problem by absorbing the consumer credit risk and paying the workshop in full at point of sale while the customer pays the BNPL provider over four to twenty-four monthly instalments. The economic effect at the workshop is materially higher estimate approval rates (industry data suggests +15% to +30% lift) and materially higher average transaction values (customers approve more comprehensive repairs when they can pay over time). The strategic effect for SalisAuto is a differentiated customer-experience feature that competitor garage management systems cannot easily match. The partnership architecture covers four operational surfaces: **embedded BNPL flow** (the BNPL option surfaces inside the SalisAuto customer-portal payment screen and the workshop in-shop invoice screen, without redirecting to external interfaces); **credit decisioning** (the BNPL provider runs real-time credit checks, returns an approval or denial with documented reasoning); **settlement** (workshop is paid in full minus the BNPL transaction fee, typically within T+1 to T+3); **dispute resolution** (chargebacks, refunds, customer disputes handled through documented integration). Tabby and Tamara have different consumer-credit positioning, slightly different merchant economics, and different geographic coverage; both are operationally important. SAMA regulates the BNPL sector under the Finance Companies Control Law and the BNPL Regulation; the partnership architecture complies. Year-1 target: live Tabby and Tamara integrations adopted by 30% of Premium-tier customers. Year-3 target: 60% adoption with material transaction-volume contribution.

---

## Table of Contents

1. The Saudi BNPL Landscape — Tabby, Tamara, and Adjacent Players
2. Why Embedded BNPL Matters for Workshops
3. Partnership Architecture
4. The Embedded BNPL Customer Flow
5. Credit Decisioning Mechanics
6. Settlement and Reconciliation
7. Dispute and Chargeback Workflow
8. SAMA Regulatory Considerations
9. Customer-Experience Design
10. Sample BNPL Partnership Term Sheet
11. Use Cases — How BNPL Partnerships Operate
12. Related Topics and Adjacent Documents
13. Sources
14. Audiences

---

## 1. The Saudi BNPL Landscape — Tabby, Tamara, and Adjacent Players

Saudi Arabia has emerged as one of the largest BNPL markets in the MENA region. Tabby and Tamara are the dominant providers, each with multi-million-user bases, regulatory licensing, and partnerships across e-commerce, retail, and increasingly services.

### 1.1 Tabby

Tabby is a Saudi-headquartered BNPL provider operating across KSA, UAE, Kuwait, and Bahrain. Tabby's user base exceeds 10 million; its merchant network is in the tens of thousands. Tabby's product range includes:

- **Split-in-4** — pay the purchase in four equal instalments, the first at point of sale and three monthly. No interest if paid on schedule.
- **Pay-in-30** — pay the full amount within 30 days, no instalment plan.
- **Tabby Plus** — longer-term financing for higher-value purchases.

Tabby's positioning is mass-market consumer financing with strong brand recognition. Tabby is licensed by SAMA under the Finance Companies Control Law.

### 1.2 Tamara

Tamara is also Saudi-headquartered, operating across KSA, UAE, and Kuwait. Tamara's user base and merchant network are at similar scale to Tabby. Tamara's product range:

- **Split-in-3** — three equal instalments, similar to Tabby's Split-in-4 but with three payments.
- **Pay-in-30** — comparable to Tabby's.
- **Tamara Plan** — longer-term financing.

Tamara is also SAMA-licensed.

### 1.3 Other Players

- **Madfu** — Saudi BNPL targeting essential-purchase categories
- **Spotii** — UAE-headquartered with KSA presence
- **PostPay** — UAE-headquartered

For most workshops, Tabby and Tamara represent the primary integration priorities. Other providers may be added based on workshop-customer demand.

### 1.4 Tabby vs Tamara — Why Both

The decision to integrate both Tabby and Tamara (rather than a single provider) reflects three factors: **consumer choice** (customers have brand preferences and existing accounts), **approval-rate optimisation** (a customer rejected by one provider may be approved by another), and **risk diversification** (depending on a single BNPL provider concentrates settlement risk). Both integrations operationalise as parallel options in the payment flow.

## 2. Why Embedded BNPL Matters for Workshops

BNPL addresses a specific commercial problem: the gap between the workshop's recommended repair scope and the customer's immediate payment capacity.

### 2.1 The Estimate-Approval Problem

A workshop diagnoses a vehicle and prepares an estimate covering the full recommended scope. The customer sees the total and reacts. Common reactions to a large estimate include: defer the entire repair, approve only the most urgent line items, request a quote shopping comparison, walk away.

Workshop data suggests that approximately 30-35% of estimates over SAR 5,000 receive partial approval or rejection due to payment capacity (versus product-fit objections). The estimates are not rejected because the customer disputes the necessity — they are deferred because the customer cannot pay the full amount immediately.

### 2.2 The BNPL Effect

When a BNPL option is offered at point of estimate approval, the customer's mental calculation shifts from "Can I pay SAR 9,000 today?" to "Can I afford SAR 750 per month for 12 months?" The latter is a much more answerable question, and the answer is more often yes.

Workshop data with BNPL integration suggests:
- Estimate approval rate lifts +15-25% on estimates over SAR 5,000
- Average approved scope lifts +10-20% (customers approve more of the recommended scope when payment is spread)
- Average transaction value lifts +25-40% on the BNPL-approved subset

### 2.3 Workshop Cash Flow

The BNPL provider pays the workshop in full at point of sale (minus the BNPL transaction fee). The workshop does not carry the consumer credit risk and does not wait for instalments — the cash flow improvement is immediate.

### 2.4 Strategic Differentiation

For SalisAuto as a platform, embedded BNPL is a differentiated feature. Competitor garage-management systems can theoretically integrate BNPL but most do not; offering live integrations with Tabby and Tamara is a competitive advantage in sales conversations.

## 3. Partnership Architecture

The partnership architecture comprises commercial agreements with each BNPL provider, technical integration through their respective APIs, and operational workflows for credit decisioning, settlement, and dispute resolution.

```
BNPL PARTNERSHIP — Architecture

┌─────────────────────────────────────────────────────────────┐
│                    BNPL PROVIDER (Tabby)                    │
│                                                             │
│   ┌──────────────────────────────────────────────────────┐  │
│   │ Credit Engine │ Settlement Engine │ Customer App     │  │
│   │ KYC / Compliance │ Risk Models │ Customer Comms      │  │
│   └──────────────────────────────────────────────────────┘  │
│                                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            │ Tabby Merchant API
                            │ (REST, OAuth2)
                            │
┌───────────────────────────▼─────────────────────────────────┐
│             SALISAUTO BNPL CONNECTOR                        │
│   - Tabby connector module                                  │
│   - Tamara connector module (parallel)                      │
│   - Standardises BNPL flows into uniform UI                 │
│   - PDPL-compliant data handling                            │
│                                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              SALISAUTO PLATFORM                             │
│                                                             │
│   Customer Portal:               Workshop Point-of-Sale:    │
│   - Pay option presents BNPL     - Estimate screen shows    │
│     alongside cards, mada, etc.   BNPL option in payment    │
│   - In-flow application           - Workshop can guide      │
│   - Approval / denial result      customer through flow     │
│                                                             │
│   Job Card:                      Settlement & Reconcile:    │
│   - BNPL transaction record       - BNPL settlement tracking│
│   - Status: Approved/Settled      - Cash-flow reporting     │
│   - Payout reference              - Reconciliation reports  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 4. The Embedded BNPL Customer Flow

The customer flow from estimate to BNPL approval has been deliberately designed to feel native to the workshop experience rather than like a financial application.

### 4.1 At Estimate Presentation

The workshop's service advisor presents the estimate (in-shop or through the customer portal). The payment options shown include: cash, card (mada, Visa, Mastercard), Apple Pay, STC Pay, **Tabby Split-in-4** (with the per-instalment amount displayed prominently), **Tamara Split-in-3** (with the per-instalment amount displayed).

Per-instalment displays for an example SAR 8,400 estimate:
- Tabby Split-in-4: "4 payments of SAR 2,100, first today, 3 monthly. 0% interest."
- Tamara Split-in-3: "3 payments of SAR 2,800, monthly. 0% interest."

The presentation is uniform and non-promotional — BNPL is one payment option among several, not a default or push.

### 4.2 Customer Selects BNPL

The customer indicates BNPL preference. The flow continues:

- If the customer is an existing Tabby/Tamara user with a registered account, they enter their mobile number and authenticate via OTP. The BNPL provider runs the credit check and returns an approval or denial within a few seconds.

- If the customer is a new user, a brief application captures necessary KYC data and runs the credit check. The application typically takes 60-90 seconds.

### 4.3 Approval Decision

The BNPL provider returns a real-time decision:

- **Approved** — the BNPL provider commits to settle the workshop and the customer's instalment schedule activates.
- **Approved with reduced amount** — the BNPL provider approves a partial amount (e.g., SAR 5,000 of the SAR 8,400 estimate). The customer can choose to pay the gap through another method, reduce the estimate scope, or decline.
- **Denied** — the credit check did not pass. The customer can try the other BNPL provider, choose a different payment method, or defer the work.

### 4.4 Repair Execution

If approved, the workshop proceeds with the work as standard. The job card carries the BNPL transaction reference. The workshop sees the BNPL settlement status (pending settlement, settled).

### 4.5 Settlement

The BNPL provider settles the workshop typically within T+1 to T+3 banking days of the transaction completion. The settlement includes the gross transaction amount minus the BNPL merchant fee.

### 4.6 Customer Instalment Schedule

The customer's instalment schedule is managed by the BNPL provider through their customer app. The customer makes monthly payments to the BNPL provider, not to the workshop. The workshop has no further involvement in the customer's BNPL repayment.

## 5. Credit Decisioning Mechanics

The credit decisioning is owned entirely by the BNPL provider. The SalisAuto integration passes transaction context to the provider and receives the decision; the provider's credit algorithm is proprietary.

### 5.1 Context Provided to BNPL Provider

The integration passes to the BNPL provider: customer mobile number (or existing customer identifier), transaction amount, transaction category (workshop service), customer's vehicle details (anonymised if customer is new), workshop identifier and location.

### 5.2 BNPL Provider's Credit Assessment

The BNPL provider runs assessment incorporating: customer's BNPL history with the provider, KYC compliance status, SAMA-permitted credit-bureau data, transaction-amount limits per customer tier, anti-fraud signals (device, IP, behavioural).

### 5.3 Approval Latency

Approval decisions return within typically 2-5 seconds for existing users, 30-90 seconds for new users (KYC processing). The latency is a key user-experience constraint — slow approvals interrupt the workshop transaction flow.

### 5.4 Approval Limits

BNPL providers maintain per-customer transaction limits. A customer's approval is subject to:
- Per-transaction maximum (typically SAR 5,000-15,000 for new users, higher for established users)
- Aggregate outstanding limit (sum across all active BNPL transactions)
- Velocity limits (number of transactions per period)

Workshops occasionally encounter customers requesting BNPL on transactions above the customer's limit. The integration surfaces clearly when the requested amount exceeds the approved amount.

### 5.5 Decline Reasoning

Declined transactions return a documented reason category (without granular customer-credit detail, which would breach customer privacy). Workshops do not see the customer's underlying credit history; they see only the approval/denial decision.

## 6. Settlement and Reconciliation

Settlement is the cash-flow mechanism that delivers the workshop's operational benefit.

### 6.1 Settlement Timing

Tabby and Tamara settle typically on T+1 to T+3 banking days. The exact timing varies by provider plan and merchant tier.

### 6.2 Settlement Amount

The settlement amount equals the gross transaction amount minus the BNPL merchant fee. Merchant fees typically run 2.5%-7% depending on the BNPL plan, transaction size, and merchant tier:

- Tabby Split-in-4: typically 4-7% merchant fee
- Tabby Pay-in-30: typically 1-3%
- Tamara Split-in-3: typically 3-6%
- Tamara Plan (longer-term): typically 5-8%

The merchant fee is the workshop's economic cost of accepting BNPL. The cost is offset by the higher estimate-approval rate and higher average transaction value enabled by BNPL.

### 6.3 Settlement Tracking in SalisAuto

The SalisAuto integration tracks settlement status per transaction. The workshop's financial dashboard shows: pending settlements (transactions completed, settlement not yet received), recent settlements (with reference matching to job cards), settlement totals by BNPL provider, monthly aggregate views.

### 6.4 Reconciliation

When the BNPL settlement arrives at the workshop's bank account, the integration auto-matches the deposit to the original transaction(s). Settled transactions are flagged in the dashboard. Unmatched deposits (rare; usually timing or reference issues) are surfaced for manual reconciliation.

### 6.5 Financial Reporting

The integration produces financial reports separating BNPL-paid revenue (settled), pending settlement, and merchant fees paid. These reports feed the workshop's accounting (often the bundled SalisAuto accounting module).

## 7. Dispute and Chargeback Workflow

BNPL transactions can be disputed by the customer through the BNPL provider's customer-service flow. The workshop's involvement is mediated through the BNPL provider.

### 7.1 Customer Dispute Initiation

If a customer disputes a transaction (claiming the work was not performed, the work was defective, the amount is incorrect), they contact the BNPL provider. The BNPL provider notifies the workshop through the integration.

### 7.2 Workshop Response

The workshop has a defined response window (typically 7-14 days) to provide evidence: job-card records, completion documentation, customer signature confirmations, photo evidence, communication records. The integration supports submission of evidence directly through the dispute interface.

### 7.3 BNPL Provider Decision

The BNPL provider reviews evidence and customer claim, reaches a decision: dispute denied (customer pays normally), dispute partially upheld (workshop refunds partial amount), dispute fully upheld (workshop refunds in full, transaction reversed).

### 7.4 Settlement Reversal

If a dispute is upheld in the customer's favour, the original settlement is reversed (clawed back from the workshop). The workshop sees the reversal in their settlement reporting.

### 7.5 Chargeback Frequency

Chargebacks on workshop transactions are relatively rare (the work is observable, the customer experience is in-person, customer signatures are typically captured). Workshops with high chargeback rates may face merchant-fee adjustments or programme review.

## 8. SAMA Regulatory Considerations

SAMA regulates the BNPL sector. The regulatory framework affects both the BNPL providers and (to a lesser extent) merchants integrating with them.

### 8.1 BNPL Provider Licensing

Tabby and Tamara hold SAMA licences under the Finance Companies Control Law. The licensing covers consumer protection, transparent pricing, data protection, complaint handling, and prudential requirements.

### 8.2 Merchant Obligations

Merchants accepting BNPL must:
- Verify the BNPL provider's licence status (not difficult; the licences are public)
- Not promote BNPL as "interest-free" if interest may apply in some scenarios
- Not pressure customers to accept BNPL
- Comply with the BNPL provider's merchant agreement (which incorporates SAMA-required terms)

### 8.3 Customer Data Sharing

Customer data shared with the BNPL provider is for the purpose of credit assessment and transaction processing. The data sharing is documented in the customer's PDPL consent at the point of selecting BNPL. SalisAuto's integration architecture ensures the consent is captured before any data is transmitted.

### 8.4 No Embedded Lending by SalisAuto

SalisAuto is not a lender and does not extend credit. The BNPL relationship is between the customer and the BNPL provider; SalisAuto is the merchant-integration technology provider. This clear demarcation keeps SalisAuto outside the financial-services regulatory perimeter.

### 8.5 Sharia Compliance Considerations

Some customers prefer sharia-compliant financing. Tabby and Tamara both have sharia-compliant product structures (avoiding riba / interest). The presentation in the SalisAuto payment screen does not need to make a sharia distinction explicitly but the products are positioned consistent with sharia compliance.

## 9. Customer-Experience Design

The customer experience for BNPL has been designed to feel like a payment option, not a financial product application.

### 9.1 Presentation Neutrality

BNPL is presented alongside cash, card, and digital-wallet options. No visual emphasis is applied to BNPL. The customer chooses based on their preference.

### 9.2 Per-Instalment Display

The per-instalment amount is displayed prominently so the customer can immediately assess affordability ("SAR 2,100/month for 4 months" is the cognitive anchor, not the SAR 8,400 total).

### 9.3 Approval Speed

Approval decisions return within seconds for existing users. The flow does not stall the customer's interaction with the workshop.

### 9.4 Decline Grace

A declined BNPL application is handled with sensitivity: the customer is offered alternative payment options without prejudice; no announcement is made (no "Sorry, your BNPL application was declined" public message). The workflow respects the customer's privacy.

### 9.5 Post-Transaction Clarity

After a successful BNPL transaction, the customer receives clear documentation: instalment schedule, due dates, BNPL provider contact information, transaction reference. The workshop's role ends at the transaction; subsequent customer questions go to the BNPL provider.

### 9.6 Workshop Coaching

Workshop staff receive coaching on BNPL: when to mention it (after presenting the estimate), how to mention it neutrally (as one of several options), what to do with declines (gracefully offer alternatives). The coaching aims to make BNPL a smooth customer-service element, not a sales-pressure tool.

## 10. Sample BNPL Partnership Term Sheet

```
SALISAUTO – [BNPL PROVIDER] MERCHANT INTEGRATION AGREEMENT
───────────────────────────────────────────────────────────

PARTIES
  BNPL Provider:  [Tabby / Tamara legal entity, SAMA licence]
  SalisAuto:      [SalisAuto legal entity TBD]

SCOPE OF INTEGRATION
  - Embedded BNPL option in SalisAuto-integrated workshops
  - Real-time credit decisioning via Provider API
  - Settlement and reconciliation via SalisAuto integration
  - Dispute workflow integration
  - Customer onboarding through SalisAuto-facilitated flow

OBLIGATIONS — BNPL PROVIDER
  - Provide Merchant API access and documentation
  - Provide real-time credit decision SLA (5-10 sec target)
  - Settle workshops per documented settlement schedule
  - Maintain SAMA licence in good standing
  - Provide dispute-resolution process
  - Support workshops through dispute investigations
  - Provide quarterly transaction analytics

OBLIGATIONS — SALISAUTO
  - Maintain functioning integration per Provider specification
  - PDPL-compliant data handling for customer data exchanged
  - Customer-consent capture before data transmission
  - Workshop training and adoption support
  - Settlement reconciliation tracking
  - Provide aggregated transaction analytics back to Provider

ECONOMIC TERMS
  Merchant fee: Per documented merchant agreement
                Workshop pays Provider via settlement deduction
  Settlement margin to SalisAuto: 1.5%-2.5% of transaction
                value (Provider pays SalisAuto from Provider's
                merchant-fee margin; no impact on workshop)
  No fees from workshops to SalisAuto for the integration

DATA PROTECTION
  Customer data shared for credit decision only
  Per-transaction consent captured
  PDPL compliance documented
  No customer credit data exposed to workshop or SalisAuto

CO-MARKETING (OPTIONAL)
  Co-marketing fund: SAR [100K-300K]/year shared 50/50
  Joint promotion of BNPL adoption among workshops

CHANGE CONTROL
  Material API changes require 60-day notice
  Workshop-experience changes require Joint review

TERM
  Initial:    24 months
  Renewal:    12-month auto-renew
  Termination: 90-day notice for convenience
              Immediate for SAMA enforcement action
              Immediate for material data breach

DISPUTE RESOLUTION
  Good-faith negotiation, binding arbitration (DIFC),
  KSA commercial courts

GOVERNING LAW
  Kingdom of Saudi Arabia
```

## 11. Use Cases — How BNPL Partnerships Operate

### Use Case 1 — Customer Approves Expanded Scope

A workshop diagnoses a 2017 Honda Accord with combined brake, suspension, and air-conditioning issues. Full recommended scope: SAR 8,200. The customer initially says "Just do the brakes." The service advisor offers Tabby Split-in-4: "If you do the full scope, it's SAR 2,050/month for 4 months. Want me to check eligibility?" The customer accepts. Tabby approves the SAR 8,200 instantly. The customer approves the full scope; the workshop performs the work; revenue captured is SAR 8,200 instead of SAR 2,400 (brakes only) — a SAR 5,800 incremental revenue capture.

### Use Case 2 — Tamara Approval After Tabby Decline

A customer's Tabby application returns a partial approval (SAR 4,000 of SAR 7,000 estimate). The service advisor offers Tamara as alternative; the customer is a Tamara user. Tamara approves the full SAR 7,000. The customer chooses Tamara. The workshop captures the full revenue. The dual-provider integration has rescued the transaction.

### Use Case 3 — Settlement Reconciliation Smooth Workflow

A 12-bay workshop processes 28 BNPL transactions in a week (mix of Tabby and Tamara). The following week, settlements arrive in their bank account — 18 Tabby settlements on Tuesday and Wednesday, 10 Tamara settlements on Wednesday and Thursday. The SalisAuto integration auto-matches each deposit to the original transaction. The workshop's financial dashboard shows: 28 BNPL transactions, 28 settlements received, SAR 156,400 gross BNPL revenue, SAR 7,820 merchant fees (5% blended), SAR 148,580 net received. Reconciliation takes the finance person 5 minutes versus the historical 90-minute end-of-month process.

### Use Case 4 — Customer Dispute Resolution

A customer disputes a SAR 5,800 transmission repair, claiming the issue has recurred two weeks after the repair. They open the dispute through Tabby's customer service. Tabby notifies the workshop through the integration. The workshop responds with: the original job-card showing the diagnosis and repair, the technician's notes on the transmission rebuild, post-repair quality-check photos, the customer's pickup acknowledgement signature, and the SalisAuto-tracked warranty offer (the workshop offers a 60-day warranty on the rebuild). The workshop invites the customer back for warranty service. Tabby reviews; the dispute is resolved by mutual agreement (customer returns for warranty service which fixes the recurring issue); the original transaction settlement is not reversed.

### Use Case 5 — BNPL Adoption Drives Estimate Acceptance KPI

A 6-branch body shop chain in Jeddah adopts SalisAuto with both BNPL integrations active. Before BNPL, their estimate-approval rate on estimates over SAR 5,000 was 67%; their average approved scope was 78% of recommended. After 6 months of BNPL integration: estimate-approval rate climbs to 84%, average approved scope to 91%, average transaction value lifts by 27%. The chain's total revenue rises 19% over the period — with BNPL adoption being the primary attributed driver (BNPL transaction share rises from 0% to 31% of revenue).

## 12. Related Topics and Adjacent Documents

- `00_theme_overview.md` — channel-mode taxonomy and ecosystem strategy.
- `07_insurance_partnerships.md` — insurance integration that often intersects with BNPL on customer-pay portions (deductibles, out-of-coverage work).
- `_TOPIC_FULL/10_integrations.md` — broader integration catalogue.
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — payment-processing fees as part of transaction revenue stream.

## 13. Sources

- `_ORGANIZED/business/financials_and_gtm.md` — partnership strategy and payment processing references.
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — Theme 7 enumeration of Tabby/Tamara for consumer financing on big-ticket repairs.
- Public SAMA regulatory documentation on BNPL framework.
- Tabby and Tamara public merchant documentation.
- PDPL guidance for customer data exchange in financial services context.

## 14. Audiences

- **Head of Channel** — programme owner.
- **Financial Services Strategic Alliance Manager** — BNPL relationships.
- **Partner Engineering** — BNPL integration build and maintenance.
- **Workshop Customers** — beneficiaries of the integration.
- **Customer Success** — workshop adoption coaching.
- **Compliance and Legal** — PDPL, SAMA compliance.
- **Finance** — settlement and reconciliation operations on the SalisAuto side.

---

*Theme 7 / Sub-topic 8 — Financial Services Partnerships — Tabby, Tamara, and Embedded BNPL*
