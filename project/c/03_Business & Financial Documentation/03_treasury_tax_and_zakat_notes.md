# Treasury, Tax and Zakat Notes

| | |
|---|---|
| **Audience** | Finance, founder, external accountant and Zakat advisor, auditors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_unit_economics.md](01_unit_economics.md) · [../04_Investor & Shareholder Documentation/03_pre_ipo_readiness_summary.md](../04_Investor%20%26%20Shareholder%20Documentation/03_pre_ipo_readiness_summary.md) · [../Management_Functionalities/02_approvals_workflow_and_audit_trail.md](../Management_Functionalities/02_approvals_workflow_and_audit_trail.md) |

## Summary
These notes summarise how SALIS AUTO manages cash, banking, foreign exchange, VAT, Zakat, withholding tax and, once multi-entity, transfer pricing. They restate the treasury plan (plan 32) and connect it to the product's own compliance features so that finance staff see both the corporate obligation and the platform capability that supports it. Nothing here is legal or tax advice; the external accountant and Zakat advisor remain the authorities.

## Principles

1. Cash is oxygen: the company always holds at least 12 months of base-case operating expense.
2. Compliance first, optimisation second.
3. Simple structures over clever ones.
4. Hedge real risk; never speculate on currency.
5. Banks are chosen for operational reliability, not only price.

## Banking architecture

| Account | Purpose |
|---|---|
| Operating account at a Saudi-licensed bank | Anchor relationship; day-to-day payments |
| Sweep account | Short-term liquidity |
| Reserve account | Tax liabilities (VAT, Zakat provisions) |
| Escrow or customer-funds account | Opened once payment volumes warrant |
| Secondary Saudi bank | Operational redundancy |
| Foreign-currency account | USD vendor payments (cloud, tooling) |
| International bank (post-seed) | Investor inflows where needed |

Hygiene: all accounts mapped to the general ledger; statements reconciled weekly with a lag under five business days; bank fees reviewed quarterly; signatory list kept current.

## Signatory matrix

| Action | Approver | Verifier |
|---|---|---|
| Payments under SAR 10K | Function lead | Finance |
| Payments SAR 10K to 100K | Finance plus function lead | Founder |
| Payments above SAR 100K | Founder plus Finance | Board notice once a board exists |
| Wire transfers | Two of three signatories | Independent call-back verification |
| New beneficiary set-up | Finance plus Founder | Out-of-band verification |
| Account opening or closing | Founder | Bank KYC |

## Cash and FX policy

- Operating buffer: minimum 12 months of base-case OpEx at all times.
- Idle cash: interest-bearing accounts at Saudi-licensed banks with staircase maturities. No equities, commodities, speculative instruments or operational crypto.
- Reporting: daily cash position, weekly 12-week rolling forecast (accuracy target within plus or minus 5%), monthly forecast-versus-actual, quarterly liquidity stress test, annual policy review.
- Functional currency is SAR. USD exposure comes from cloud, third-party tools and some investor inflows. Because SAR is pegged to USD, natural hedging is sufficient; forward contracts are used only when annual USD spend exceeds 10% of OpEx and forecast volatility crosses the agreed threshold. FX losses should stay under 1% of OpEx.

## VAT

| Item | Practice |
|---|---|
| Rate | 15% standard rate applied per Saudi rules |
| Returns | Prepared monthly by the external accountant, submitted by the 25th |
| Evidence | The ZATCA invoice archive inside the platform supports VAT audit; invoices are retained for 5 years |
| Platform support | VAT is auto-calculated on every invoice line; the VAT summary report and VAT Collected / VAT Remitted reports are available to ADMIN, MANAGER and ACCOUNTANT roles |

The product's own ZATCA Phase 2 workflow (validate required fields, generate the Base64 TLV QR code, submit for clearance) applies to invoices the company issues to its tenants as well as to tenants' invoices to their customers. Until live credentials are configured, submission returns a development stub; finance must confirm live credentials before relying on clearance for real filings.

## Zakat

- Rate: 2.5% on the Zakat base (business assets and liabilities as defined by ZATCA).
- Filing: annual, through the external Zakat advisor.
- Provision: built quarterly into the reserve account; documentation maintained continuously.
- Corporate income tax applies only if non-resident shareholding crosses the relevant threshold; this is reviewed at each funding round.

## Withholding tax and cross-border

- Payments to non-residents (cloud vendors, foreign contractors, certain licences) are reviewed for KSA withholding-tax obligations before payment.
- Treaty positions are documented.
- Once UAE or Bahrain entities or a holding company exist: functional analysis, inter-company agreements, cost-plus pricing for engineering-hub services, annual transfer-pricing report, and master file / local file as required.

## Working capital

| Target | Value |
|---|---|
| Days sales outstanding | Under 35 days |
| AR aging review | Weekly (buckets: current, 31 to 60, 61 to 90, 90+ days, matching the platform's AR report) |
| Dunning | Automated |
| AP cycle | 30 days by default unless a contract states otherwise |
| Early-payment discounts | Taken when the annualised return beats opportunity cost |

Cash lags ARR because Growth-and-above tenants are billed annually and Starter monthly; the 12-week forecast models both.

## Anti-bribery, AML and sanctions

Customer KYC for chains and enterprise accounts; vendor KYC for major suppliers; politically exposed person screening; sanctions screening for international counterparties; suspicious-transaction reporting per Saudi rules. The platform's audit trail supports evidence requests.

## Saudi incentives to pursue

- HRDF subsidies for Saudi-national hiring.
- Vision 2030 programme grants where eligible.
- Monsha'at SME programmes (including approved-vendor status).
- R&D credits or comparable schemes if available `[to confirm eligibility]`.

## Advisors and cadence

External Saudi-licensed accountant on retainer; external Zakat and VAT advisor; transfer-pricing advisor when relevant; external auditor from Year 2; relationship managers at both primary banks. Pre-IPO readiness expects VAT and Zakat to be clean and cross-border transfer pricing scoped by Year 3, tax provisions audited by Year 6.

## Treasury KPIs

| KPI | Target |
|---|---|
| Cash buffer | At or above 12 months of OpEx, always |
| DSO | Under 35 days |
| Weekly forecast accuracy | Within plus or minus 5% |
| Late tax filings | 0 |
| Material tax assessments | 0 |
| Unauthorised payments | 0 |
| Bank reconciliation lag | Under 5 business days |

## Open items
- Confirm the current external accountant and Zakat advisor engagements and their filing calendars.
- Confirm whether ZATCA live credentials are configured on the company's own billing tenant.
- Confirm R&D incentive eligibility with Monsha'at or the relevant programme.
