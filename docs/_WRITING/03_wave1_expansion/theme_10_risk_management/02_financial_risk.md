# Financial Risk Deep Dive

**Document type:** Risk category deep dive — Financial
**Audience:** Board, Audit Committee, CFO (founder, acting), Finance lead, External auditor, Investors
**Status:** v1.0 — May 2026
**Owner:** Founder (acting CFO) → CFO appointment scheduled Q2 2027
**Review cadence:** Monthly finance review, quarterly Audit Committee, annual board

---

## Executive Summary

Financial risk for SalisAuto is dominated by three structural exposures: (1) currency-pair asymmetry, where revenue is invoiced in SAR (pegged to USD at 3.75) but a material share of cost-of-revenue (OpenAI, AWS, Twilio) is denominated in USD, exposing margin to peg-break tail risk; (2) customer concentration, where the top three customers currently represent 47% of contracted ARR, well above the 25% Audit Committee escalation threshold; (3) accounts-receivable aging, where dealer customers operate on 60–90 day payment cycles against SalisAuto's 30-day terms, creating chronic working-capital stress. Beyond these structural risks, the document treats fraud (payment manipulation, expense fraud, payroll fraud, vendor-invoice fraud), treasury and cash management, and working-capital optimisation. Financial Annualised Loss Expectancy across the top-10 financial risks is SAR 285K/year, dominated by FX (SAR 110K), AR write-offs (SAR 75K), and concentration (SAR 60K). Mitigation roadmap: USD natural hedge via opening a USD operating account (Q3 2026), customer-concentration reduction to <30% by Q4 2026, segregation-of-duties controls before the second finance hire (Q1 2027), and a treasury policy approved by Q4 2026.

---

## Table of Contents

1. Why Financial Risk Matters at Stage
2. Risk Taxonomy & Register
3. Currency Risk (SAR/USD)
4. Customer Concentration Risk
5. Accounts Receivable Aging Risk
6. Fraud Risk
7. Treasury & Cash Management
8. Working Capital Optimisation
9. Financial Controls & Segregation of Duties
10. Quantification & Monte Carlo
11. Use Cases
12. Related Topics
13. Sources & References
14. Audiences

---

## 1. Why Financial Risk Matters at Stage

Pre-Series-A startups often defer formal financial risk management until a "real" CFO arrives. SalisAuto rejects this approach for three reasons: (1) at sub-SAR-10M ARR, a single material financial loss event (FX dislocation, customer default, fraud) can compress runway by 6+ months — sufficient to force a down-round or distressed sale; (2) investor confidence in financial controls is increasingly a Series-A gating criterion in Saudi venture capital following several high-profile portfolio-company governance failures in 2024–2025; (3) the founder's bandwidth for ad-hoc financial firefighting is the binding constraint on go-to-market velocity. A disciplined financial risk programme is the cheapest insurance against founder distraction.

### 1.1 Stage-appropriate scope

The financial risk function at SalisAuto today comprises: monthly close + variance analysis, weekly cash-position report, AR aging review, vendor-payment approval workflow, FX exposure dashboard, and quarterly risk-register update. It does NOT yet include: full SOX-equivalent ICFR, internal audit, formal hedging instruments, or treasury asset management — all planned for 2027+.

---

## 2. Risk Taxonomy & Register

| Risk ID | Title | L | I | R | Category | Owner |
|---|---|---|---|---|---|---|
| FIN-001 | SAR/USD peg-break devaluation | 1 | 5 | 5 | FX | Founder |
| FIN-002 | OpenAI USD pricing escalation | 4 | 3 | 12 | FX/cost | Founder |
| FIN-003 | Customer concentration > 25% in top 3 | 5 | 3 | 15 | Concentration | Founder |
| FIN-004 | Top-1 customer default | 2 | 5 | 10 | Concentration | Founder |
| FIN-005 | Chronic AR > 90 days | 4 | 3 | 12 | AR aging | Founder |
| FIN-006 | Customer bad-debt write-off | 3 | 3 | 9 | AR | Founder |
| FIN-007 | Payment manipulation via Stripe | 2 | 4 | 8 | Fraud | Founder |
| FIN-008 | Expense / reimbursement fraud | 3 | 2 | 6 | Fraud | Founder |
| FIN-009 | Vendor-invoice impersonation fraud | 3 | 4 | 12 | Fraud | Founder |
| FIN-010 | Payroll fraud (ghost employee) | 1 | 4 | 4 | Fraud | Founder |
| FIN-011 | Cash-position miscalculation → overdraft | 2 | 4 | 8 | Treasury | Founder |

---

## 3. Currency Risk (SAR/USD)

### 3.1 Exposure structure

SalisAuto's revenue and most expenses are denominated in Saudi Riyals (SAR), which has been pegged to the US Dollar at SAR 3.75 = USD 1.00 since 1986 by the Saudi Central Bank (SAMA). The peg has held through multiple oil-price cycles and geopolitical shocks, supported by approximately USD 450B of SAMA foreign reserves. The peg is a tier-1 macroeconomic commitment of the Kingdom and a centrepiece of the GCC currency cooperation framework.

However, SalisAuto carries a structural USD cost exposure:

| Cost line | Annual USD spend | Annual SAR equivalent | % of total COGS |
|---|---:|---:|---:|
| OpenAI API | 280,000 | 1,050,000 | 32% |
| AWS infrastructure | 180,000 | 675,000 | 21% |
| Twilio SMS/WhatsApp | 60,000 | 225,000 | 7% |
| Stripe processing fees | 35,000 | 131,250 | 4% |
| Other USD SaaS | 45,000 | 168,750 | 5% |
| **USD-denominated total** | **600,000** | **2,250,000** | **69%** |

While revenue is collected in SAR (~SAR 7.2M projected 2026), the operating cost base is 69% USD-pegged through vendor relationships. The mathematical exposure is therefore:

**If peg breaks and SAR depreciates by X%:** USD costs increase by X% in SAR terms while revenue holds flat. A 10% peg break would compress gross margin by approximately 6.4 percentage points (USD costs grow by SAR 225K against unchanged revenue).

### 3.2 Peg-break scenario analysis

| Scenario | Probability | SAR/USD rate | Margin impact | Annual hit (SAR) |
|---|---|---|---|---|
| Peg holds (base case) | 90% | 3.75 | 0 | 0 |
| Mild widening (band managed) | 7% | 3.80 (+1.3%) | -0.8pp | -29,000 |
| Material depreciation | 2.5% | 4.20 (+12%) | -7.7pp | -270,000 |
| Severe break | 0.5% | 5.00 (+33%) | -21.5pp | -750,000 |
| **Expected loss** | | | | **-19,500** |

### 3.3 Hedging strategy

At current scale, formal FX hedging via forwards or options is not cost-effective (transaction costs and minimum sizes from Saudi banks). Instead, SalisAuto pursues a "natural hedge" approach:

**Phase 1 (Q3 2026)** — Open a USD operating account with HSBC Saudi Arabia. Receive any USD-denominated customer revenue (planned: SaaS contracts with multinational dealer groups) directly into USD. Pay USD vendors from USD account where possible (AWS supports USD billing; OpenAI USD-billed via card).

**Phase 2 (Q1 2027)** — Negotiate SAR-denominated pricing with critical vendors where feasible. Twilio offers SAR billing for KSA-domiciled customers — migrate. AWS will not bill SAR.

**Phase 3 (Q3 2027)** — Once USD exposure exceeds USD 1M/year, evaluate forward contracts with HSBC. Hedge horizon 12 months, 50% of forecast exposure.

**Phase 4 (2028+)** — Formal treasury policy with hedging mandate.

### 3.4 OpenAI USD-pricing escalation risk (FIN-002)

A distinct but related risk: OpenAI's per-token pricing has historically declined (3 separate price cuts in 2024) but could rise sharply if (a) regulatory cost increases hit OpenAI's compute spend, (b) competitive dynamics shift to capacity rationing, (c) sanctions or trade restrictions affect Middle East customers. A doubling of OpenAI pricing (not unprecedented for premium models like GPT-5+) would add SAR 1.05M to annual COGS.

Mitigations:
- Multi-model architecture (Anthropic Claude as warm backup)
- Aggressive caching layer (already 38% cache hit rate)
- Per-customer token budgets enforced at API layer
- Annual review of "best-fit" model per use case (cost vs quality trade-off)

---

## 4. Customer Concentration Risk

### 4.1 Current concentration profile (May 2026)

| Customer | Type | Annual contract value (SAR) | % of ARR | Contract term |
|---|---|---:|---:|---|
| Top 1 — Major dealer group A | Multi-branch | 1,800,000 | 25% | 24 months remaining |
| Top 2 — Major dealer group B | Multi-branch | 990,000 | 14% | 18 months remaining |
| Top 3 — Government tender pilot | Pilot | 580,000 | 8% | 12 months remaining |
| Customers 4–10 | Mid-market | 1,800,000 | 25% | Mixed |
| Long tail (50+ customers) | SMB | 2,030,000 | 28% | Mixed |
| **Total ARR** | | **7,200,000** | **100%** | |

**Top-3 concentration: 47%.** This is significantly above the Audit Committee escalation threshold of 25% and well above the appetite tolerance of 15%. Concentration is a *known accepted* risk in early-stage growth, but actively managed.

### 4.2 Concentration-reduction roadmap

| Quarter | Target top-3 % | Strategy |
|---|---:|---|
| Q2 2026 (current) | 47% | Active mitigation phase |
| Q3 2026 | 40% | SMB acquisition push; current contracts grow but slower than long-tail |
| Q4 2026 | 32% | Cross-sell to mid-market |
| Q1 2027 | 25% (target tolerance) | Crossover from concentration-mitigation to growth |
| Q4 2027 | < 20% | Concentration risk effectively closed |

### 4.3 Top-customer default scenario (FIN-004)

If Customer #1 (SAR 1.8M ARR) defaults or churns: ARR drops by 25%, runway compresses by approximately 4 months, the company likely triggers an emergency bridge fundraise. Mitigations:
- 24-month contract term with auto-renewal
- Quarterly executive QBR with customer
- Diversification within customer (multiple branches → no single-branch dependency)
- Personal relationship with CEO documented
- Annual renewal-risk assessment

---

## 5. Accounts Receivable Aging Risk

### 5.1 AR aging snapshot (May 2026)

| Bucket | Amount (SAR) | % of total | Provision % | Provision (SAR) |
|---|---:|---:|---:|---:|
| Current (0–30 days) | 420,000 | 52% | 0% | 0 |
| 31–60 days | 230,000 | 28% | 2% | 4,600 |
| 61–90 days | 105,000 | 13% | 10% | 10,500 |
| 91–120 days | 38,000 | 5% | 30% | 11,400 |
| > 120 days | 17,000 | 2% | 70% | 11,900 |
| **Total** | **810,000** | **100%** | | **38,400** |

### 5.2 Days Sales Outstanding (DSO)

Current DSO: 41 days against contractual terms of 30 days. Industry benchmark for B2B SaaS in KSA: 45–55 days (customer payment culture). SalisAuto is performing slightly better than benchmark but the absolute DSO ties up ~SAR 810K of working capital — meaningful at current cash position of SAR 4.2M.

### 5.3 AR collection programme

- Day 0 — Invoice issued via ZATCA-compliant e-invoicing
- Day +14 — Friendly reminder email
- Day +28 — Pre-due notification (phone or WhatsApp)
- Day +35 — Polite collection email
- Day +50 — Firm collection call by founder
- Day +75 — Service downgrade notice
- Day +90 — Service suspension with documented escalation to customer CEO
- Day +120 — Legal collection notice via Saudi commercial court
- Day +180 — Full write-off after specific reserve

### 5.4 Bad-debt provisioning policy

SalisAuto applies a forward-looking expected-credit-loss (ECL) model under IFRS 9. Provision rates calibrated annually against actual write-off history (currently 0.8% of revenue, increasing to a planned 1.2% provision as a conservative buffer).

---

## 6. Fraud Risk

The four primary fraud vectors for an early-stage SaaS company:

### 6.1 Payment manipulation (FIN-007)

External: attacker compromises Stripe webhook secret, manipulates refund or charge events. Mitigations: webhook signature validation, idempotency keys, daily Stripe reconciliation, founder approval for all refunds > SAR 500.

Internal: future risk when a finance hire arrives — engineering staff with Stripe API access could issue unauthorised refunds. Mitigations planned: separate refund-approval workflow outside Stripe direct API access.

### 6.2 Expense / reimbursement fraud (FIN-008)

Staff submits inflated or fabricated expense claims. At current 8-person headcount, the risk surface is low. Controls: founder approves all expenses > SAR 200, receipts mandatory, monthly review of total reimbursements per person against baseline.

### 6.3 Vendor-invoice impersonation fraud (FIN-009)

Highest-likelihood fraud vector for SalisAuto. Attacker impersonates a legitimate vendor (OpenAI, AWS, Twilio, a Saudi vendor) and emails a "bank account change" notice diverting payment. Industry data: 27% of B2B payment fraud attempts in GCC in 2024 used this vector. Controls:
- Bank account changes require two-factor verification (call to known vendor contact)
- Bank account database held in finance system, not email
- Quarterly vendor-bank-account reconciliation
- Annual fraud awareness training for all staff with payment authority

### 6.4 Payroll fraud — ghost employee (FIN-010)

Low likelihood at current scale (founder personally approves payroll), but a known risk as headcount grows. Controls (designed to scale): mandatory bank-account verification at hire, quarterly headcount reconciliation between HR system and payroll, payroll variance review month-over-month, surprise payslip review with random employees.

### 6.5 Fraud risk maturity

| Control area | Current | Target Q4 2026 |
|---|---|---|
| Segregation of duties | Single approver | Founder + finance lead |
| Authority matrix | Implicit (founder approves all) | Documented, signed |
| Fraud awareness training | Ad hoc | Annual mandatory |
| Whistleblower channel | Founder mailbox | External anonymous channel |
| Fraud risk assessment | Annual (informal) | Annual (Audit Committee) |
| External fraud review | None | Annual by external auditor |

---

## 7. Treasury & Cash Management

### 7.1 Cash position management

Current cash holdings (May 2026):

| Account | Bank | Currency | Balance (SAR equiv) | Purpose |
|---|---|---|---:|---|
| Operating (SAR) | Al Rajhi Bank | SAR | 2,800,000 | Day-to-day operations |
| Money-market deposit | Riyad Bank | SAR | 1,200,000 | 30-day notice, 5.2% APY |
| USD operating (planned Q3 2026) | HSBC KSA | USD | — | USD revenue & vendor pay |
| Stripe holdback | Stripe | SAR | 145,000 | Payment-processor reserve |
| **Total** | | | **4,145,000** | |

### 7.2 Treasury policy (draft, to be approved Q4 2026)

**Investment principles:**
- Preservation of capital before yield
- Liquidity preference — minimum 12 months operating cash on instant access
- Authorised instruments: Saudi-licensed bank deposits, Saudi government short-term notes (T-bill equivalents). NOT authorised: equities, crypto, private investments, structured products
- Counterparty diversification: no single bank > 60% of cash holdings
- Counterparty quality: Tier-1 Saudi banks only (Al Rajhi, Riyad, ANB, SNB) plus international Tier-1 (HSBC) for USD

**Authorities:**
- Founder: any single movement up to SAR 500K
- Founder + Board approval: movements > SAR 500K
- All movements logged with paired authoriser/approver (after second finance hire)

### 7.3 Cash-flow forecasting

13-week rolling cash forecast updated weekly. Driver-based model with monthly customer-payment timing, payroll, vendor payments, tax payments (VAT, ZATCA, GOSI, withholding). Forecast accuracy target: ±5% on closing balance at 4 weeks out.

---

## 8. Working Capital Optimisation

### 8.1 Cash conversion cycle

```
CCC = DSO + DIO - DPO
    = 41   +  0  - 28
    = 13 days
```

SalisAuto's working capital is moderately positive — the company finances 13 days of operating activity from its own cash. Targets:

| Component | Current | Target Q4 2026 | Lever |
|---|---:|---:|---|
| DSO (days) | 41 | 35 | Earlier invoicing, payment-link automation |
| DPO (days) | 28 | 40 | Renegotiate vendor terms post-12-month maturity |
| CCC (days) | 13 | -5 (negative WC) | Combined effect frees ~SAR 250K of cash |

### 8.2 Customer-payment acceleration tactics

- **Stripe-enabled payment links** on every invoice → 24% of customers now pay within 7 days vs 41 baseline
- **Annual prepay discount** — 8% discount for annual upfront → 31% of new customers accept
- **Late-payment fee** in contracts — 1.5% per month on overdue balances → improves payment discipline
- **Automated reminders** at days 14, 28, 35 → cut DSO by 6 days in measured cohort

### 8.3 Vendor-payment optimisation

- Where vendor pricing allows, defer to NET-45 or NET-60 (most don't, but bulk Twilio buys do)
- Annual prepay discounts evaluated case-by-case — only accepted when savings exceed cost of cash at 5.2% money-market rate

---

## 9. Financial Controls & Segregation of Duties

### 9.1 Current SoD state (May 2026)

At 8-person headcount with founder-as-CFO, formal segregation of duties is impossible. Compensating controls:

| Function | Owner | Compensating control |
|---|---|---|
| Vendor onboarding | Founder | External CPA reviews quarterly |
| Vendor payment authorisation | Founder | Bank dual-control above SAR 200K (founder + co-signer) |
| Customer invoicing | Founder + Sales lead | System-generated from CRM, manual override logged |
| Refund authorisation | Founder | All refunds in Stripe dashboard, daily reconciliation by external CPA |
| Payroll | Founder | External payroll bureau, founder approves variance |
| Bank reconciliation | External CPA | Monthly with founder sign-off |
| Financial statement preparation | External CPA | Quarterly review |
| Internal audit | None | Annual external audit |

### 9.2 SoD evolution as finance team grows

| Headcount stage | Finance team | Key SoD steps |
|---|---|---|
| Now (8) | Founder + external CPA | Status quo |
| 15 | + Finance Lead | Finance Lead handles AP, founder approves > SAR 50K |
| 25 | + Bookkeeper | Bookkeeper enters, Finance Lead approves, founder authorises |
| 40 | + CFO | CFO owns programme, founder steps back to Board oversight |
| 60 | + Internal auditor | Independent assurance function established |

---

## 10. Quantification & Monte Carlo

### 10.1 Top-10 financial risks — ALE (FAIR-Lite)

| Risk ID | LEF | Avg loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|
| FIN-001 (peg break) | 0.005 | 4,000,000 | 20,000 |
| FIN-002 (OpenAI price up) | 0.3 | 200,000 | 60,000 |
| FIN-003 (concentration) | 0.5 | n/a (impact embedded in FIN-004) | — |
| FIN-004 (top-1 default) | 0.05 | 1,200,000 | 60,000 |
| FIN-005 (chronic AR) | 0.6 | 50,000 | 30,000 |
| FIN-006 (bad-debt write-off) | 0.4 | 75,000 | 30,000 |
| FIN-007 (Stripe manipulation) | 0.02 | 250,000 | 5,000 |
| FIN-008 (expense fraud) | 0.3 | 20,000 | 6,000 |
| FIN-009 (vendor invoice fraud) | 0.15 | 350,000 | 52,500 |
| FIN-010 (payroll fraud) | 0.02 | 100,000 | 2,000 |
| FIN-011 (overdraft) | 0.4 | 50,000 | 20,000 |
| **Total ALE** | | | **285,500** |

### 10.2 Monte Carlo runway simulation

A 10,000-iteration Monte Carlo over 12-month forward cash position with input distributions:
- Monthly revenue: normal(600K, σ=80K)
- Monthly opex: normal(580K, σ=45K)
- FX rate: bimodal — 99.5% mass at 3.75, 0.5% mass at 4.50
- One-time risk events (each independent): vendor-invoice fraud (15% chance, SAR 350K), top-1 default (5% chance, SAR 600K immediate cash shortfall)

Output:
- 50th percentile runway: 18.2 months
- 25th percentile: 14.8 months
- 10th percentile: 11.1 months (board warning threshold)
- 5th percentile: 8.7 months (bridge-financing trigger)
- 1st percentile: 4.2 months (existential)

This distribution informs the founder's recommendation to maintain 18+ months runway buffer and trigger Series A fundraise no later than the 12-month-remaining mark.

---

## 11. Use Cases

### Use Case 1 — Monthly close & variance analysis
External CPA prepares trial balance and management accounts by working day 5 → founder reviews variance to plan > 10% → variance commentary added → distributed to investors as part of monthly update.

### Use Case 2 — Suspected vendor-invoice fraud
Email arrives "from OpenAI" requesting bank-account change → finance verifies via known OpenAI account-manager number → confirmed fraudulent → email reported, IOC shared with Saudi banking-fraud unit → all-staff training reminder issued within 24 hours.

### Use Case 3 — Top-customer late payment
Customer #1 invoice 75 days overdue → founder calls CFO of customer → root cause: AP team change → revised payment date confirmed in writing → AR aging updated → customer escalated for QBR within 30 days.

### Use Case 4 — Cash-runway scenario planning (Series A prep)
Founder runs Monte Carlo with Series A close at +6 months, +9 months, +12 months scenarios → identifies 9-month case requires bridge → bridge term sheet conversation begun 4 months before need → optionality preserved.

### Use Case 5 — Annual treasury policy refresh
Audit Committee reviews policy → approves changes (e.g., adds Riyad Bank Tier-1 bond fund as authorised) → policy signed → cascaded to founder's treasury operations.

---

## 12. Related Topics

- `_TOPIC_FULL/25_project_history_and_governance.md` — governance origin
- `theme_01_saudi_regulatory/*` — ZATCA, VAT, withholding tax detail
- `theme_10_risk_management/03_operational_risk.md` — vendor concentration overlap
- `theme_10_risk_management/05_compliance_risk.md` — regulatory financial risk
- `theme_17_founder_executive/*` — founder-as-CFO transition

---

## 13. Sources & References

- IFRS 9 — Financial Instruments (expected credit loss model)
- COSO ERM 2017
- AICPA — Statement on Standards for Attestation Engagements
- ACFE — 2024 Report to the Nations (fraud statistics)
- SAMA — Saudi Central Bank publications on peg and reserves
- Saudi Tax Law — Royal Decree M/113, VAT, withholding tax framework
- ZATCA e-invoicing technical specifications

---

## 14. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 2, 4 (concentration) | Approve hedging & concentration strategy |
| CFO (when hired) | All | Operate the programme |
| Founder (acting CFO) | All | Operate the programme |
| Investors | 3 (FX), 4 (concentration), 10 (Monte Carlo) | Risk-adjusted valuation |
| External auditor | 9 (controls), 6 (fraud) | Audit-planning input |
| Sales lead | 4 (concentration), 5 (AR) | Customer payment discipline |
| External CPA | All | Operating partner |

---

*End of Financial Risk Deep Dive.*
