# Theme 8.W2.1 — Multi-Currency Treasury Operations

> **The treasury playbook for a multi-country SaaS group.** This document is the operating manual for SalisAuto's group treasury function once it operates across SAR (KSA base), AED (UAE), USD (board-reporting and intercompany), EUR (European OEM payables and EU contractor pay), and the secondary GCC ledgers in BHD, OMR, QAR and KWD. It covers banking-relationship architecture, FX hedging policy, intercompany settlement mechanics, cash repatriation and dividend planning, and the controls infrastructure (signatories, dual approval, payment thresholds, virtual accounts) that turns a five-bank-account operation into a defensible group treasury.

---

## Executive Summary

SalisAuto's treasury complexity multiplies non-linearly with each new country: a single-country KSA operation runs from one bank (Al Rajhi or SNB) in one currency (SAR) with one tax authority (ZATCA). A four-country group (KSA + UAE + Bahrain + Oman) runs from at least four banks, holds at least three currencies (SAR/AED/USD), faces three e-invoicing regimes, and exposes the group to cross-border withholding tax on intercompany flows. The recommended treasury architecture is a hub-and-spoke model with the UAE entity as the regional treasury hub (using DIFC's reputational depth and the AED-USD peg as a natural USD-proxy), KSA holding only operating-cash balances, and a single board-reporting consolidation in USD. FX hedging policy is conservative: peg currencies (SAR, AED, BHD, OMR, QAR) are treated as USD-equivalent for short-tenor exposures; the KWD basket-peg and the EUR are hedged via forwards above a $250K rolling exposure threshold. Intercompany settlements run monthly on a netting cycle with documented transfer-pricing memoranda. The Year-3 treasury headcount is one Group Treasurer plus a half-time FP&A analyst; the technology stack is Kyriba or Trovata at the high end, or HighRadius/Tipalti at the mid-tier.

---

## Table of Contents

1. Why Treasury Becomes a Discipline at the Multi-Country Threshold
2. The Currency Map — SAR, AED, USD, EUR, and the Five Pegged GCC Ledgers
3. Banking-Relationship Architecture — One Bank per Country vs Regional Hub
4. FX Hedging Policy — Pegs, Forwards, and the Hedging Threshold
5. Intercompany Settlements — Netting Cycles, Transfer Pricing, and Withholding Tax
6. Cash Repatriation and Dividend Planning — Getting Profit to the Holding Company
7. Controls Infrastructure — Signatories, Dual Approval, Virtual Accounts, Reconciliation
8. The Treasury Technology Stack — Kyriba, Trovata, HighRadius, Tipalti
9. Use Cases — Realistic Treasury Decisions
10. Related Topics and Adjacent Documents
11. Sources
12. Audiences

---

## 1. Why Treasury Becomes a Discipline at the Multi-Country Threshold

Treasury, at the single-country stage, is barely a function. The CFO or Finance Manager opens one operating account at Al Rajhi or Saudi National Bank, links the company's billing system to it for collections, runs payroll out of it via the Mudad WPS file, and reconciles the bank statement monthly. There is no FX exposure (the SAR is pegged to USD at 3.75 and all customer invoices are in SAR), no intercompany flow (there is one entity), no withholding-tax management, and no need for a treasury policy. A part-time bookkeeper can run the cash function competently.

That changes the moment SalisAuto incorporates its UAE entity. Even with the AED also pegged to USD (at 3.6725), the group now has two operating banks, two tax authorities billing the same intercompany services differently, two payroll regimes, and a mismatch between where revenue is collected (UAE customers pay the UAE entity in AED) and where costs are incurred (engineering payroll in KSA in SAR; senior management compensation possibly in USD via a Singapore or Cayman holdco; cloud and SaaS costs in USD via AWS, Stripe and similar). The Group CFO now needs an answer to: How much cash do we leave in the UAE entity vs sweep up? Who pays whom for shared services? When the UAE entity buys engineering hours from the KSA entity, what is the transfer price, and what withholding tax applies on cross-border payment? If a customer pays in EUR (because they're a European OEM treasury), where does the EUR sit? When does it get converted? Who decides the conversion rate is acceptable?

By the time the group adds Bahrain, Oman, Qatar and Kuwait, the complexity is materially worse: four more bank accounts, four more local-currency ledgers (BHD, OMR, QAR, KWD), four more tax authority touchpoints, and four more intercompany flows. The treasury function is no longer optional bookkeeping — it is a defensible group capability with policy, controls, and technology behind it. Industry benchmarks suggest the inflection happens at roughly $5M ARR or 3+ legal entities, whichever comes first. SalisAuto crosses both thresholds during Year 2 of the multi-country plan.

The cost of getting treasury wrong is high and asymmetric. Stuck cash in a Qatari LLC that cannot dividend efficiently to the holdco is dead money. An intercompany services agreement without a documented transfer-pricing methodology invites tax adjustments at audit. A payment fraud event on a $200K vendor wire that did not go through dual approval is uninsurable and often unrecoverable. An FX mismatch on a large EUR contract (e.g., a contract signed at 1.08 USD/EUR that settles when the rate is 1.12) wipes out the margin. The treasury function exists to prevent these specific failure modes.

## 2. The Currency Map — SAR, AED, USD, EUR, and the Five Pegged GCC Ledgers

SalisAuto's multi-country group operates in nine distinct currencies, which it is useful to bucket into three categories.

**Category A — USD-pegged and USD-proxy currencies.** Five of the six GCC currencies are pegged to the US dollar at fixed rates: SAR at 3.75 (pegged since 1986), AED at 3.6725 (since 1997), BHD at 0.376 (since 1980), OMR at 0.3845 (since 1986), and QAR at 3.64 (formally since 2001). The Saudi Central Bank, Central Bank of the UAE, Central Bank of Bahrain, Central Bank of Oman and Qatar Central Bank all maintain these pegs through open-market operations backed by sovereign reserves. From a treasury perspective, holding SAR or AED is economically equivalent to holding USD on a short-tenor basis (<12 months), and FX risk against USD is effectively zero. Forward-curve premiums on SAR/USD and AED/USD typically trade at near-parity reflecting the credibility of the peg. The group's FX policy treats Category A exposures as USD-equivalent for hedging-threshold purposes and does not hedge them as a matter of course.

**Category B — Basket-pegged and managed-float currencies.** The Kuwaiti dinar (KWD) is pegged not to the USD but to an undisclosed basket of currencies dominated by the USD with weights for the EUR, GBP, and JPY. The Central Bank of Kuwait sets the official rate daily; recent volatility is low (typically <1.5% annualised) but the rate does drift against USD over multi-year horizons. Kuwait's KWD position is meaningful only when SalisAuto starts collecting KWD revenue at scale, which is partner-only mode in Year 3 and direct mode only after a catalyst event. KWD-USD exposures above $50K rolling are reviewed monthly by the Group Treasurer.

**Category C — Floating reserve currencies.** The USD is the group's reporting currency, the EUR is the second-most-important reserve currency for European OEM contracts and European contractor payroll, and the GBP appears occasionally for UK-resident contractors or Lloyd's-of-London insurance premia. FX risk against the USD is real for EUR and GBP and is hedged above defined thresholds.

```
SALISAUTO CURRENCY MAP
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  Category A (USD-pegged): SAR  AED  BHD  OMR  QAR           │
│    Treated as USD-equivalent. Not hedged.                   │
│                                                             │
│  Category B (basket-pegged): KWD                            │
│    Reviewed monthly. Hedged above $50K rolling exposure.    │
│                                                             │
│  Category C (floating): USD (reporting) EUR  GBP            │
│    EUR/GBP hedged via 3-month forwards above $250K.         │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

The reporting currency is USD for board reporting, investor reporting (the Series B and C investors are US- or Dubai-USD-denominated), and Group consolidated financial statements. Local statutory accounts are in local currency per jurisdiction (SAR for KSA per SOCPA standards, AED for UAE per IFRS in AED, BHD/OMR/QAR for those countries per IFRS). Conversion to USD for consolidation uses month-end spot rates for balance-sheet items and monthly-average rates for income-statement items, per IAS 21 (or IFRS-equivalent at the group level).

## 3. Banking-Relationship Architecture — One Bank per Country vs Regional Hub

The default banking architecture for a multi-country group is "one local-bank account per country." This is operationally correct (every country needs a local-currency account to receive customer collections, pay local payroll into the WPS, and settle local tax authority obligations), but it is treasury-architecturally insufficient. The recommended architecture is hub-and-spoke: local operating accounts in every country plus a regional treasury hub that aggregates surplus cash and runs intercompany funding.

**The regional treasury hub.** The recommended hub is the UAE entity, banked at **Emirates NBD Group** (the largest UAE bank by assets, with strong USD correspondent relationships through New York), **Mashreq Bank** (preferred for SaaS-friendly digital banking and Mashreq NEO Business), or **HSBC UAE** (preferred for international groups with EUR and GBP exposures). The UAE hub holds USD operating balances (since the AED is USD-pegged, holding AED at Emirates NBD or USD at HSBC are economically equivalent), receives intercompany payments from operating subsidiaries, and originates intercompany funding to subsidiaries that need it. The DIFC's reputational depth and the UAE's lack of FX controls make this an efficient hub.

**The operating spoke accounts.** Each operating subsidiary holds at least one local-currency account at a top-tier local bank: **Al Rajhi Bank** or **Saudi National Bank** for the KSA entity, **Ahli United Bank** or **National Bank of Bahrain** for Bahrain, **Bank Muscat** for Oman, **Qatar National Bank** or **Commercial Bank** for Qatar, **National Bank of Kuwait** or **Boubyan Bank** for Kuwait. The operating spoke holds approximately 30–60 days of local operating cash; surplus is swept to the regional hub weekly or monthly via intercompany funding.

**The reporting and investor banking.** A USD account at a US or international correspondent (typically **JPMorgan Chase**, **Citi**, or **HSBC**) holds the cash reserves earmarked for runway and investor reporting. This is the bank that fields ACH-pull from Stripe USD merchant accounts, holds the Series C funding wire balance, and originates international vendor payments for non-MENA suppliers (AWS, Notion, Linear, etc.).

| Bank | Country | Currency | Role | Typical Setup Cost |
|---|---|---|---|---|
| Al Rajhi Bank | KSA | SAR | Operating spoke | Free |
| Saudi National Bank | KSA | SAR | Operating spoke alternate | Free |
| Emirates NBD | UAE | AED + USD | Regional hub | Free, AED 5K min balance |
| Mashreq Bank | UAE | AED + USD | Hub alternate (SaaS-friendly) | Free, NEO Business |
| HSBC UAE | UAE | Multi-currency | International correspondent | AED 25K min balance |
| Ahli United Bank | Bahrain | BHD + USD | Operating spoke | BHD 1K min balance |
| Bank Muscat | Oman | OMR | Operating spoke | OMR 500 min balance |
| Qatar National Bank | Qatar | QAR | Operating spoke (when QFC entity live) | QAR 10K min balance |
| National Bank of Kuwait | Kuwait | KWD | Operating spoke (partner-mode reserve) | KWD 500 min balance |
| JPMorgan Chase / Citi | US | USD | Reporting & investor | $0–$10K min balance |

The hub-and-spoke architecture has three benefits. First, it concentrates FX activity at the hub, where the volume justifies negotiated FX margins with the bank's treasury desk (typically 30–50 bps off mid-market vs 150–250 bps for retail-treated operating accounts). Second, it concentrates idle cash at the hub, where it can earn money-market yields (USD money-market funds at 4–5% in 2025–2026) rather than sitting in zero-yield current accounts. Third, it concentrates intercompany funding origination at one entity, simplifying the transfer-pricing audit trail.

## 4. FX Hedging Policy — Pegs, Forwards, and the Hedging Threshold

FX hedging policy must be written, board-approved, and reviewed annually. The recommended SalisAuto policy is conservative and rule-based.

**Policy 1 — USD-pegged currencies are not hedged as a matter of course.** SAR, AED, BHD, OMR and QAR are treated as economically equivalent to USD for hedging purposes. The group accepts the (theoretically non-zero, practically near-zero) risk of a peg break. The reasoning: forward-cover premiums on these currencies are non-trivial (50–150 bps annualised), and a peg break is a sovereign-credit event that would correlate with broader catastrophic exposures the group cannot hedge against (regional war, oil-price collapse, sovereign default). Holding USD as a substitute for SAR or AED is operationally costly (currency-conversion costs on every payable) without providing real risk reduction.

**Policy 2 — KWD exposures above $50K rolling are hedged via 3-month NDFs.** The Kuwaiti basket-peg is more variable than the USD pegs. Non-deliverable forwards in KWD/USD are available through major regional banks (HSBC, Standard Chartered, Emirates NBD) at 75–125 bps. Hedging is via 3-month rolling forwards covering 75% of expected KWD receipts.

**Policy 3 — EUR exposures above $250K rolling are hedged via 3-month forwards.** EUR/USD volatility is meaningfully higher (annualised 8–12%). EUR exposures arise from European OEM contracts (BMW, Mercedes-Benz, Audi/VW), European contractor pay (a German or French independent contractor invoicing in EUR), and European SaaS vendors. The treasurer maintains a rolling 3-month EUR forward book at 75% coverage, sourced from the regional hub's bank treasury desk at 30–50 bps.

**Policy 4 — GBP exposures above $100K rolling are hedged via 3-month forwards.** Same rationale as EUR; UK exposure is smaller and the threshold lower.

**Policy 5 — Speculative FX positions are prohibited.** The treasury function is not a profit centre. Forward positions exist only against documented underlying commercial exposures (a signed customer contract in EUR, a committed vendor payable in GBP). Naked forward positions are a policy violation.

**Policy 6 — FX gains and losses are reported transparently.** Quarterly board reporting includes a line on realised and unrealised FX gain/loss, the hedge effectiveness ratio per ASC 815 / IFRS 9, and a forward-looking exposure summary. Surprises to the board are a treasury failure.

```
HEDGING DECISION TREE
┌─────────────────────────────────────┐
│ Is the exposure USD or USD-pegged?  │ ─── Yes → No hedge
└──────────┬──────────────────────────┘
           │ No
           ▼
┌─────────────────────────────────────┐
│ Is the rolling exposure > threshold?│ ─── No → No hedge
└──────────┬──────────────────────────┘
           │ Yes ($50K KWD / $100K GBP / $250K EUR)
           ▼
┌─────────────────────────────────────┐
│ Document the underlying commercial  │
│ exposure (contract, PO, payable)    │
└──────────┬──────────────────────────┘
           │
           ▼
┌─────────────────────────────────────┐
│ Source 3-month forward via hub bank │
│ Cover 75% of expected exposure      │
└─────────────────────────────────────┘
```

## 5. Intercompany Settlements — Netting Cycles, Transfer Pricing, and Withholding Tax

Intercompany flows in the SalisAuto group arise from three sources: (i) cost-sharing for centralised functions (engineering in KSA serves all countries; finance and legal in the UAE hub serve all countries), (ii) revenue-sharing where one entity sells to a customer in another country (the KSA entity invoices a Bahraini customer via passport mode), and (iii) intra-group funding (the UAE hub funds working capital for the Oman entity during its launch quarter).

**Transfer-pricing methodology.** The group adopts the OECD Transfer Pricing Guidelines as the standard, with two main methods: (a) **cost-plus** for shared services (engineering, finance, legal, marketing) — the providing entity invoices the receiving entity for fully-loaded cost plus a markup, typically 5–10% for routine services and 10–15% for high-value engineering, supported by a benchmarking study refreshed every two years; (b) **resale-minus** for revenue-share situations — the contracting entity recognises the revenue, then pays the delivering entity a service fee representing the local entity's contribution. Each method is documented in an Intercompany Services Agreement (ICSA) signed between the entities, with country-level transfer-pricing files maintained per the relevant local rules (KSA ZATCA transfer-pricing bylaws since 2019; UAE FTA transfer-pricing regulations under the 2022 CIT law; Qatar and Bahrain following OECD-aligned but country-specific rules).

**Withholding tax considerations.** Cross-border intercompany payments often attract withholding tax in the source country. KSA imposes withholding tax on outbound payments for services (15% in many cases, reduced by treaty), royalties (15%), and management fees (20% under broad interpretations). UAE imposes no withholding tax on outbound payments (a significant advantage of the UAE hub). Qatar imposes 5% withholding on technical-services fees. Bahrain and Kuwait generally do not impose withholding on intercompany services. The group's intercompany structure is designed to minimise withholding leakage: flows from KSA outbound are minimised (KSA tends to be a net receiver, not a net payer, in the cost-sharing flow), and where outbound flows are necessary, the UAE-KSA double-tax treaty (in force since 2024) is leveraged to reduce withholding rates where possible.

**Netting cycle.** Intercompany invoices accumulate during the month and are netted monthly. The Group Treasurer prepares a netting report on the 25th of each month listing all intercompany payables and receivables; the net cash settlement (typically only the residual after offsetting) is wired on the 28th. This reduces wire fees, reduces FX conversion costs, and concentrates the audit trail.

**Documentation.** Every intercompany invoice carries a reference to the underlying ICSA, the transfer-pricing methodology, the underlying cost base or revenue base, and the markup percentage. The General Counsel and the Tax Director jointly approve the ICSA template and review intercompany flows quarterly for compliance.

## 6. Cash Repatriation and Dividend Planning — Getting Profit to the Holding Company

Profitable subsidiaries accumulate retained earnings. Eventually that cash must reach the holding company — for investor distributions, for funding new-country launches, or for M&A. Repatriation mechanics differ by country.

**KSA.** Dividends from a Saudi LLC to its foreign parent are subject to 5% withholding tax (per the Income Tax Regulations); treaty reductions apply where available (the UAE-KSA treaty in force from 2024 reduces the rate to 5% for direct corporate shareholders, often already at the statutory rate but with cleaner documentation). The dividend must be declared by the shareholders' resolution and the cash transfer accompanied by tax-residency certificates and the relevant zakat/tax clearance. Repatriation timing is typically annual after the audited statutory accounts are finalised (typically Q2 of the following year).

**UAE.** No withholding tax on dividends to foreign parents (regardless of jurisdiction). The UAE hub is therefore the most repatriation-friendly entity in the group. Cash held in the UAE entity can be dividended to the ultimate parent (whether a Cayman, Singapore, or Delaware holdco) without leakage. This is a structural advantage of the UAE hub.

**Bahrain.** No withholding tax on dividends. Repatriation from Bahrain is operationally simple.

**Qatar.** 0% withholding on dividends to non-resident corporate shareholders under the 2018 Income Tax Law for QFC-licensed entities; 0% for onshore entities as well in the standard case. Repatriation is clean but the onshore-entity profit accumulation may itself be limited by the local-sponsor structure.

**Oman.** No withholding tax on dividends since 2020 (the prior 10% rate was suspended). Repatriation is straightforward subject to the Oman Tax Authority clearance.

**Kuwait.** No withholding tax on dividends to non-residents under the current Foreign Investment Law framework, but corporate income tax on the entity's profits (15%) reduces the dividendable pool. Kuwaiti partner structures may add complexity.

The group's repatriation strategy is to sweep operating cash regularly to the UAE hub (via intercompany funding rather than dividends, which is operationally faster and tax-neutral when transfer pricing is intact), then dividend annually from the UAE hub to the ultimate parent. Annual dividend timing aligns with the parent's distribution policy (typically a single annual dividend post-audit).

## 7. Controls Infrastructure — Signatories, Dual Approval, Virtual Accounts, Reconciliation

A multi-country treasury without controls is a fraud vector. The recommended controls are:

**Bank signatory matrix.** Every operating account has at least two authorised signatories. Payments below $10K equivalent require one signatory's approval; payments above $10K require two signatories; payments above $100K equivalent require the Group CFO or CEO as one of the two signatories. The matrix is documented and refreshed at every personnel change.

**Dual approval for vendor payments.** Treasury technology (Kyriba, Trovata, Tipalti, Modern Treasury) enforces dual approval at the workflow level: an AP analyst initiates the payment, a Treasury Manager approves, the bank's payment portal executes. No single user can both initiate and approve.

**Vendor master controls.** New vendors are added to the vendor master only after a documented onboarding process (W-9 or W-8BEN equivalent, IBAN validation, address verification). Vendor bank account changes require out-of-band confirmation (a phone call to a pre-stored number, not a number from the change-request email) — this defeats business-email-compromise fraud, the largest single fraud vector for cross-border payments.

**Virtual accounts.** Modern banking (Emirates NBD's Smart Business, JPMorgan's virtual account structures) allows the group to allocate a unique virtual account number to each customer for receivables tracking. This dramatically improves automatic cash application during reconciliation and reduces aged unallocated cash.

**Daily and monthly reconciliation.** Every bank account is reconciled daily for high-volume accounts (collections accounts at Mashreq, Stripe sweep accounts at Chase) and monthly for low-volume accounts (the Bahrain operating account during launch quarter). Unreconciled items above $1K are escalated to the Group Treasurer within 48 hours.

**Insurance and bonding.** The group carries crime insurance (typically $1M–$5M cover via AIG or Chubb Middle East), including coverage for social-engineering fraud and computer-fraud incidents. The premium ($5K–$15K annually) is small relative to the protection.

## 8. The Treasury Technology Stack — Kyriba, Trovata, HighRadius, Tipalti

The treasury technology stack scales with the group. At the single-country stage, the bank's own portal is sufficient. At three entities and above, a dedicated treasury management system (TMS) becomes operationally necessary.

**Enterprise tier — Kyriba, FIS Quantum.** Used by groups with $50M+ ARR and 5+ entities. Provides full cash forecasting, FX hedge accounting, payment factory, bank connectivity (SWIFT, MT940, MT942), and TMS-grade audit trails. License cost is significant ($75K–$200K annually) and implementation takes 3–6 months. Overkill for SalisAuto in Year 2–3.

**Mid-market tier — Trovata, GTreasury, Treasury Intelligence Solutions.** Modern cloud-native TMS at the $25K–$75K annual price point. Trovata in particular has strong API-based bank connectivity (rather than SWIFT-based) and is well-suited to a digitally-native group banking with Emirates NBD, Mashreq NEO, JPMorgan Chase, and similar API-friendly banks. Recommended for SalisAuto from Year 3 onwards.

**AP automation — Tipalti, Bill.com, Airbase.** For the payables side specifically, AP automation tools handle vendor onboarding, invoice OCR, approval workflows, multi-currency payment execution, and 1099/equivalent reporting. Tipalti is the strongest for international groups (supports 196 countries and 120 currencies). Cost is $15K–$50K annually at SalisAuto's scale. Recommended from Year 2.

**Cash application — HighRadius, BlackLine.** Automates cash application on the receivables side, matching incoming bank receipts to open invoices. Valuable when invoice volume exceeds 1,000 monthly. SalisAuto reaches that threshold in Year 3.

**Bank reporting — Modern Treasury, Atomic.** API-based multi-bank account aggregation; useful for the Group Treasurer's daily cash position report.

The recommended Year-3 stack is Trovata (TMS) + Tipalti (AP) + Modern Treasury (bank API aggregation), running into NetSuite or a comparable cloud ERP for the general ledger and consolidation.

```
SALISAUTO TREASURY STACK (Y3)
                    ┌──────────────────────┐
                    │   NetSuite ERP/GL    │
                    └─────┬─────────┬──────┘
              ┌───────────┘         └────────────┐
              ▼                                  ▼
     ┌────────────────┐                ┌─────────────────┐
     │    Trovata     │                │     Tipalti     │
     │   (TMS, FX,    │                │   (AP, vendor   │
     │   forecasting) │                │   payments)     │
     └────────┬───────┘                └────────┬────────┘
              │                                 │
              └────────────┬────────────────────┘
                           ▼
                ┌────────────────────────┐
                │  Modern Treasury / API │
                └──────────┬─────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
   Al Rajhi (SAR)    Emirates NBD       JPMorgan (USD)
                     (AED/USD hub)
```

## 9. Use Cases — Realistic Treasury Decisions

**Use case 1 — A European OEM signs a $1.2M EUR contract paid in four quarterly EUR instalments.** The Group Treasurer reviews the rolling EUR exposure: this contract takes the rolling EUR exposure above the $250K hedging threshold. The treasurer sources four 3-month EUR/USD forwards from Emirates NBD's treasury desk covering 75% of the expected receipts. The hedge is documented in the FX policy register and ASC 815 / IFRS 9 hedge accounting documentation is prepared with the auditor. Realised FX gain/loss is reported quarterly.

**Use case 2 — A vendor change-of-bank request arrives by email from a long-standing supplier.** The AP Manager flags the request for out-of-band verification. The Treasury Coordinator calls the supplier on the pre-stored number from the vendor master. The supplier confirms they did not initiate the change — it was a BEC fraud attempt. The fraudulent payment is prevented. The incident is reported to the CFO and to the cyber insurance carrier per policy.

**Use case 3 — The KSA entity has accumulated SAR 8M in surplus operating cash six months after the Series C close.** The Group Treasurer reviews the cash position and recommends a SAR 6M intercompany funding transfer to the UAE hub, leaving 60 days of KSA operating cash. The transfer is documented under the existing intercompany funding agreement (a revolving credit facility with arm's-length interest at SAIBOR + 100 bps). The cash arrives in the UAE hub, where SAR 6M is held as AED in the Emirates NBD treasury account; a money-market sweep earns ~4.5% USD yield.

**Use case 4 — A Bahraini customer pays an invoice into the KSA entity's bank account by mistake (should have gone to the new Bahrain entity).** The misallocation is detected during the daily reconciliation. The Treasury Manager initiates a corrective intercompany journal: the KSA entity holds the cash temporarily and the Bahrain entity records a receivable from KSA equal to the misallocated payment. The next monthly netting cycle settles the position. No customer-facing correction is needed; the customer accounts are reconciled internally.

**Use case 5 — The board asks for a runway re-calculation in the context of a potential M&A use of cash.** The Group Treasurer pulls the 13-week cash forecast from Trovata, layers in the M&A scenario ($3M acquisition consideration plus $500K integration costs), and confirms runway moves from 22 months to 17 months. The forecast is reviewed against the FX hedge book (no triggered re-hedging requirements), the intercompany position (no stuck cash issues), and the dividend/repatriation plan (no impact). The board approves the M&A subject to standard conditions.

## 10. Related Topics and Adjacent Documents

- `01_gcc_expansion_sequencing.md` (Wave 1) — the country sequencing that drives treasury timing.
- `02_per_country_legal_entities.md` (this wave) — the entity structures that determine intercompany flows.
- `03_country_specific_payroll.md` (this wave) — payroll FX and currency considerations.
- `04_country_manager_playbook.md` (this wave) — country GM compensation in local vs USD currency.
- Theme 4 — finance and accounting baseline (SOCPA, IFRS reporting).
- Theme 11 — board and investor reporting in USD.

## 11. Sources

- Bank for International Settlements — Triennial Survey of FX market data (latest 2022).
- Saudi Central Bank (SAMA) — SAR peg and FX operations data.
- Central Bank of the UAE — AED peg history and forward-cover data.
- OECD Transfer Pricing Guidelines (2022 edition).
- KSA Income Tax Regulations and ZATCA transfer-pricing bylaws (2019, refreshed 2024).
- UAE Federal Decree-Law 47 of 2022 (CIT) and FTA transfer-pricing guidance.
- IAS 21 and IFRS 9 (hedge accounting) standards.
- Emirates NBD, Mashreq NEO Business, Al Rajhi Bank — banking product documentation.

## 12. Audiences

- **CFO and Group Treasurer** — operating manual for the function.
- **CEO and Board** — policy approval and risk visibility.
- **External Auditor** — alignment on FX accounting and intercompany methodology.
- **General Counsel** — intercompany agreements and tax-treaty positions.
- **Country Managers** — local banking and treasury interactions.
- **Investors** — visibility into FX risk management.
