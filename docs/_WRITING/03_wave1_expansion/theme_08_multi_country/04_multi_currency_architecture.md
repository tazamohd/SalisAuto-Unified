# Theme 8.4 — Multi-Currency Architecture

> **The architectural specification for handling money in many currencies at once.** This document covers the currency storage strategy (the base-plus-display pattern, the avoidance of float arithmetic, the integer-minor-unit canonical form), FX-rate sourcing (Bloomberg, OANDA, central bank rates, the multi-source consensus model), multi-currency reporting (functional vs reporting vs presentation currency under IFRS / US-GAAP), hedging considerations for SalisAuto's specific exposure profile, currency-conversion at the point-of-sale moment, and the accounting implications of every architectural choice. The audience is engineering, finance, and treasury.

---

## Executive Summary

A multi-country SaaS platform handles three categories of money: customer-billed revenue in local currencies, internal cost flows in a mix of currencies (AWS billed in USD, payroll in country currency, third-party SaaS subscriptions in USD or EUR), and accounting-side reporting in a group functional currency (USD for SalisAuto). These three categories do not naturally reconcile; the architecture must explicitly engineer reconciliation at every layer. This document specifies the canonical pattern: store every monetary amount as an integer in the minor unit of an explicit currency code (45000 SAR-halalas, not 450.00 SAR-Riyals); never use float types for money; derive display amounts from stored amounts plus a presentation-currency conversion at render time; book accounting entries in functional currency using FX rates from a documented source at a defined timestamp; manage FX exposure separately from operational money handling. The document also specifies FX-rate sourcing (three sources, consensus, fallbacks), multi-currency invoicing (the customer sees their local currency, the company books the equivalent USD value), accounting consequences (translation gains and losses, cumulative translation adjustment), and hedging policy (what to hedge, what to absorb, what to transfer to partners). The architecture is designed to make the company auditable, to keep finance reconciliation cycles fast, and to prevent the silent FX-loss accumulation that destroys margin in poorly-architected multi-currency SaaS businesses.

---

## Table of Contents

1. Why Multi-Currency Is an Architectural Choice
2. The Monetary-Amount Storage Pattern
3. Currency Code Conventions and Edge Cases
4. FX-Rate Sourcing — Bloomberg, OANDA, Central Banks
5. Multi-Source Consensus and Fallback
6. Functional vs Reporting vs Presentation Currency
7. Invoicing in Local Currency, Booking in Functional Currency
8. Point-of-Sale Currency Conversion
9. Hedging Considerations
10. Accounting Implications and Translation
11. Use Cases
12. Related Topics and Adjacent Documents
13. Sources
14. Audiences

---

## 1. Why Multi-Currency Is an Architectural Choice

A single-currency SaaS platform can be implemented by representing money as a `decimal(12,2)` with an implicit currency. The implicit-currency assumption is invisible until the day a second currency arrives — at which point it is everywhere: in the database schema, in the API responses, in the export-to-Excel feature that produces a column called "Amount" without a unit, in the analytics pipeline that aggregates "total revenue" without conversion, in the customer-portal payment page that shows a price without a symbol. Removing implicit-currency assumptions after the fact is one of the most expensive refactors a B2B SaaS company undertakes; doing it correctly the first time is much cheaper.

SalisAuto's KSA-only build already passed through a partial form of this problem when the platform began supporting USD-denominated cross-border services to GCC enterprise customers (the "passport mode" from the overview document). The Year-2 architecture review formalised the multi-currency pattern across the codebase. This document codifies the pattern so that subsequent country launches inherit it cleanly.

The core observation is that multi-currency is not just about supporting multiple currencies in the **display layer**. It is about:

- Storing every monetary amount with an **explicit currency code** alongside the amount.
- Knowing the **functional currency** of each entity (the currency in which the entity primarily operates and that drives its bookkeeping) for accounting purposes.
- Knowing the **reporting currency** of the group (USD for SalisAuto) for consolidated financial statements.
- Knowing the **presentation currency** for any given screen, report, or export (often the user's preference, sometimes the customer's local currency, sometimes the company's functional currency).
- Sourcing **FX rates** from reliable, auditable sources at consistent timestamps.
- Booking **translation entries** when amounts move between currencies in the books.
- Reconciling **collected cash** against **booked revenue** when the two are denominated in different currencies and converted at different times.

The architecture treats each of these concerns as a separate concern with a separate ownership boundary in the codebase.

## 2. The Monetary-Amount Storage Pattern

The canonical storage pattern uses three fields per monetary amount:

```
amount_minor_unit: bigint   -- integer, never float
currency_code:    char(3)   -- ISO 4217 code
fx_context:       jsonb     -- optional rate metadata (see section 4)
```

The amount is stored as an integer in the **minor unit** of the currency: SAR are stored as halalas (1 SAR = 100 halalas), USD as cents, JPY as yen (zero decimal places), KWD as fils (1 KWD = 1000 fils — note three decimal places, unusual). The integer-minor-unit pattern eliminates floating-point rounding errors that compound silently across millions of transactions; it makes equality comparisons exact; and it aligns with the canonical libraries (Java BigDecimal, Python Decimal, JavaScript Big.js, Postgres `numeric` types used carefully).

For Postgres, the schema is:

```sql
CREATE TABLE money_amount (
    id              uuid PRIMARY KEY,
    amount          bigint NOT NULL,           -- minor unit
    currency        char(3) NOT NULL,           -- ISO 4217
    fx_context_json jsonb,                      -- rate, source, timestamp
    CHECK (currency ~ '^[A-Z]{3}$')
);
```

For the application layer, a `Money` value type wraps the pair `(amount, currency)`:

```python
@dataclass(frozen=True)
class Money:
    amount_minor: int          # halalas, fils, cents
    currency: str              # ISO 4217 code
    
    def display(self, locale: str) -> str:
        # Locale-aware formatting via ICU
        ...
    
    def __add__(self, other: 'Money') -> 'Money':
        if self.currency != other.currency:
            raise CurrencyMismatchError(...)
        return Money(self.amount_minor + other.amount_minor, self.currency)
```

Critical operational invariants: **two Money values can only be added if they share a currency**; **a Money value cannot be silently coerced to a float**; **a Money value's amount field cannot be reassigned** (the type is immutable); **a Money value cannot be persisted without its currency code**.

The pattern explicitly rejects the `decimal(12,2)` approach because Kuwait's KWD has three decimal places — `decimal(12,2)` silently truncates the third place. The integer-minor-unit pattern uses the currency's published exponent (ISO 4217 specifies KWD exponent = 3) to interpret the amount.

The pattern also explicitly rejects the "always convert to USD at storage" approach because it loses information: the customer's actual paid amount in their currency is the source-of-truth and must be retrievable verbatim from the books for audit, dispute resolution, and refund. USD-equivalent is a derived value, computed on demand from the stored local amount plus the applicable FX rate.

## 3. Currency Code Conventions and Edge Cases

ISO 4217 codifies world currencies with three-letter codes. The codes SalisAuto's architecture supports as of Year-3 plan:

| Code | Currency | Minor unit | Exponent | Notes |
|---|---|---|---|---|
| SAR | Saudi Riyal | halala | 2 | KSA |
| AED | UAE Dirham | fils | 2 | UAE; pegged to USD |
| BHD | Bahraini Dinar | fils | 3 | Bahrain; 3 decimal places |
| QAR | Qatari Riyal | dirham | 2 | Qatar |
| OMR | Omani Rial | baisa | 3 | Oman; 3 decimal places |
| KWD | Kuwaiti Dinar | fils | 3 | Kuwait; 3 decimal places |
| USD | US Dollar | cent | 2 | reporting currency |
| EUR | Euro | cent | 2 | for European supplier payments |
| EGP | Egyptian Pound | piastre | 2 | Egypt |
| JOD | Jordanian Dinar | fils | 3 | Jordan; 3 decimal places |
| MAD | Moroccan Dirham | centime | 2 | Morocco |
| KES | Kenyan Shilling | cent | 2 | Kenya |
| NGN | Nigerian Naira | kobo | 2 | Nigeria |
| ZAR | South African Rand | cent | 2 | South Africa |
| GHS | Ghana Cedi | pesewa | 2 | Ghana |
| ETB | Ethiopian Birr | santim | 2 | Ethiopia; restricted convertibility |

The **three-decimal-place currencies** (BHD, OMR, KWD, JOD) deserve specific attention. A BHD 10.000 amount is stored as `10000` minor units. A naïve display formatter that assumes two-decimal-place currencies will render `10000 BHD` as "100.00 BHD" — wrong by 10x. The display formatter must consult the currency's exponent.

The **restricted-convertibility currencies** (ETB, and historically NGN during stress periods) require additional metadata: the amount is real, but its conversion to USD is subject to availability and timing constraints. The architecture flags such currencies with a `convertibility_status` enum field on the currency lookup table.

## 4. FX-Rate Sourcing — Bloomberg, OANDA, Central Banks

FX rates flow from three categories of source: **market-rate sources** (Bloomberg, Refinitiv Eikon, OANDA, XE, Wise) provide indicative interbank rates updated continuously; **central-bank rates** (the SAMA fixing for SAR, the CBUAE for AED, the CBE for EGP) provide an official rate published once per day or as a fixing event; **transaction rates** (the actual rate at which a payment processor or a bank executed a specific FX conversion) are the realised rates for actual cash flows.

The SalisAuto architecture distinguishes these three categories explicitly because they serve different purposes:

- **Market rates** are used for **display** (the customer-portal price page shows the equivalent USD value of a SAR price), for **management reporting** (the monthly executive dashboard converts country MRR to USD), and for **point-of-sale** quote freshness.
- **Central-bank rates** are used for **statutory reporting** (tax filings often require central-bank rates for cross-border invoice translation), for **transfer pricing** (intercompany transactions are translated at official rates where required), and for **historical FX-loss measurement** (the closing rate at a balance-sheet date).
- **Transaction rates** are used for **bookkeeping** (the actual cash received in functional currency is what gets booked, regardless of any preceding indicative rate), for **reconciliation** (matching collected cash to invoiced amount surfaces the FX gain/loss on the actual conversion), and for **dispute resolution** (a customer who paid X local currency on date Y can be shown the exact USD-equivalent the company received).

The architecture has a `fx_rate` table:

```sql
CREATE TABLE fx_rate (
    id           uuid PRIMARY KEY,
    base         char(3) NOT NULL,
    quote        char(3) NOT NULL,
    rate         numeric(18, 8) NOT NULL,
    source       text NOT NULL,           -- 'bloomberg', 'oanda', 'sama', 'transaction'
    rate_type    text NOT NULL,           -- 'market', 'central_bank', 'transaction'
    timestamp    timestamptz NOT NULL,
    metadata     jsonb
);
CREATE INDEX ON fx_rate (base, quote, timestamp DESC);
```

Rates are fetched on a schedule: OANDA REST API every 15 minutes for the active currency pairs; Bloomberg via a feed handler if subscribed; central-bank rates pulled from official sources daily at the published fixing time (SAMA at 10:00 AST, CBUAE at 11:00 GST, CBE at 12:00 EET, and so on).

## 5. Multi-Source Consensus and Fallback

A single FX source is a single point of failure: if OANDA's API is down, the platform must not freeze. The architecture supports a **multi-source consensus** policy:

1. **Primary source** (OANDA) is queried first; rates are accepted if the response is fresh (within the configured staleness threshold, typically 30 minutes for active pairs).
2. **Secondary source** (XE or Wise) is queried as a cross-check; the primary rate is rejected if it deviates from the secondary by more than 1% (a deviation that would indicate a data error or a market-stress event needing human attention).
3. **Tertiary source** (the last known central-bank rate) is the fallback used if both primary and secondary fail or disagree.
4. **Stale-rate-with-warning** is the last fallback: the most recent successful rate is used and the system logs a warning; the management dashboard surfaces stale-rate situations for the CFO's attention.

Rate-source choice per use case is policy-driven:

- **Customer-portal display rates** — primary (OANDA) with secondary cross-check; cached for 15 minutes; refreshed on user action.
- **Invoice issuance** — central-bank rate of the issuance date for jurisdictions that mandate it (some tax authorities require this for cross-border invoices); market rate otherwise; rate captured in the invoice metadata so future reproduction is deterministic.
- **Bookkeeping translation** — transaction rate (actual realised) for cash transactions; central-bank rate for accrual entries; CFO-approved exception process for any other case.
- **Management reporting** — month-end market rate (the rate at the close of the last business day of the month); year-end is the same source but a defined cutoff for audit.

## 6. Functional vs Reporting vs Presentation Currency

Three accounting concepts must be kept distinct.

**Functional currency** is the currency of the primary economic environment in which an entity operates. The SalisAuto KSA entity's functional currency is SAR; the UAE entity's functional currency is AED; the future Egypt distributor relationship does not produce an entity-level functional currency for SalisAuto (the distributor is an external party). Functional currency is defined per entity, applied to the entity's bookkeeping, and determined per IAS 21 / ASC 830 criteria.

**Reporting (group / presentation) currency** is the currency in which the consolidated group financial statements are presented. SalisAuto's group reporting currency is USD. The group consolidates by translating each entity's functional-currency statements into USD using IAS 21 / ASC 830 translation rules: assets and liabilities at the closing rate of the balance-sheet date, revenue and expenses at the average rate of the period, equity at the historical rate. Translation differences accumulate in the cumulative translation adjustment (CTA) component of equity.

**Presentation currency** is the currency in which a specific report, dashboard, invoice, or screen displays values. A KSA customer's invoice is presented in SAR (the customer's expectation); the CFO's USD management dashboard is presented in USD (the group's reporting currency); a country-level operating report is presented in the country's functional currency. The architecture supports user- and report-level presentation-currency overrides without affecting the stored values.

The relationship between the three is:

```
[STORED MONEY: local currency, integer minor unit]
        │
        ├──> [FUNCTIONAL CURRENCY of the entity] ─> [REPORTING CURRENCY USD]
        │            (per-entity books)              (group consolidated)
        │
        └──> [PRESENTATION CURRENCY] = chosen at render time
                                       (defaults to local, override-able)
```

## 7. Invoicing in Local Currency, Booking in Functional Currency

A typical multi-currency invoicing flow:

1. **Customer selects a plan** priced in their local currency (e.g., a UAE customer sees AED 1,500/month).
2. **Invoice issued** in AED with a tax-invoice format compliant with UAE FTA requirements. The invoice carries the FX rate used (if the customer signed up while the entity was in passport mode and the underlying contract was USD-denominated, the AED-equivalent is computed at a documented rate and stamped on the invoice).
3. **Invoice booked** in the issuing entity's functional currency. If the UAE entity is live, the invoice is booked as AED 1,500 receivable; if passport mode (KSA entity issuing in AED), the invoice is booked as a SAR-equivalent receivable using the central-bank or specified rate of the invoice date.
4. **Cash collected** in AED via the customer's payment method (bank transfer, card, payment gateway). The cash lands in the entity's AED bank account; the transaction rate at which the gateway settled (if the gateway converts to entity-account currency) becomes the realised conversion.
5. **Accounts-receivable settled**: the invoice is matched to the cash; any difference between the invoice's stamped value and the realised cash value is booked as an FX gain or loss in the entity's P&L.
6. **Group consolidation**: the entity's AED revenue is translated to USD at the period-average rate; balance-sheet AED items at closing rate; differences flow to CTA.

The architecture supports this flow by storing the invoice's `issue_amount` (AED), the invoice's `functional_currency_equivalent` (SAR if KSA-issued), the cash receipt's `received_amount` (AED), and the realised conversion delta (the FX gain/loss). Audit trails connect each step.

## 8. Point-of-Sale Currency Conversion

Several SalisAuto product surfaces present prices to customers; each has policy on currency conversion.

**The pricing page on the marketing site** shows prices in the visitor's inferred local currency (geo-IP detection plus user override). The displayed amount is computed from a base USD price using the current market FX rate, then rounded to a psychologically clean number (e.g., USD 50 might display as SAR 189, AED 184, KWD 15.500 with explicit rounding rules per currency). The currency-conversion at this layer is for display only; the actual contract is denominated according to the customer's chosen plan currency.

**The customer-portal subscription page** shows the customer their current plan in the contract currency, with optional toggles to display USD or other-currency equivalents at current market rate. Changes to the plan are billed in the contract currency.

**The B2B Parts Network checkout** is more nuanced: parts suppliers list their prices in their preferred currency; buyers see prices in their preferred currency converted at the network's current rate; the transaction is settled in the supplier's currency with the buyer's FX risk borne by the buyer (or absorbed by the network in exchange for a transaction fee component, depending on agreement).

**Embedded financial-services pricing** (Tabby and Tamara BNPL) operate in the customer's local currency; SalisAuto receives a settlement margin already net of any FX conversion the financial-services partner runs.

The point-of-sale principle is: **the customer always sees prices in their currency**; **the contract is denominated in a single currency** (typically the customer's local currency, occasionally USD by mutual agreement); **the FX rate used to display equivalents is documented and refreshed at a defined cadence**; **the customer never pays a currency they didn't agree to**.

## 9. Hedging Considerations

A SaaS company's FX exposure has three components: **revenue exposure** (revenues earned in local currency vs costs paid in USD or other currencies), **balance-sheet exposure** (foreign-currency cash, receivables, payables on the books at any date), and **economic exposure** (the longer-run sensitivity of the business to FX movements through customer behaviour).

SalisAuto's hedging policy as of Year 3 is:

- **GCC currencies** (SAR, AED, BHD, QAR, OMR) — all USD-pegged. No active hedging warranted. Residual peg-risk is monitored but not hedged.
- **KWD** — pegged to a basket. Minor risk. Not actively hedged.
- **JOD** — pegged to USD. Not hedged.
- **MAD** — managed float against EUR-USD basket. Modest risk. Not hedged given limited revenue exposure.
- **EGP, NGN, KES, GHS** — significant FX volatility risk. **Risk transferred to distributors and JV partners** through contractual structures (the distributor bears the FX-loss between local invoicing and USD remittance to SalisAuto). Where SalisAuto retains direct exposure (passport-mode customers), exposure is capped at a defined ceiling (e.g., no more than USD 100K in EGP receivables on the books at any one date); above the ceiling, a non-deliverable forward (NDF) is considered.
- **ETB** — non-convertible. No exposure assumed.

The CFO maintains a quarterly hedging review that updates the policy based on observed and forward-looking volatility. Hedging instruments, if used, are vanilla NDFs through a relationship bank (HSBC, Standard Chartered, or Citi for cross-border treasury); exotic instruments are not used.

## 10. Accounting Implications and Translation

The accounting consequences of multi-currency operations cluster into four areas.

**Transactional FX gains and losses** are recognised in the entity's P&L when a transaction's settlement value differs from its booked value due to FX movement between booking and settlement dates. A SalisAuto KSA entity that issues an invoice in AED at SAR-equivalent 1,000 and collects cash that converts to SAR 1,003 books a SAR 3 FX gain in the period of collection. Material amounts surface in the period FX line.

**Translation gains and losses** arise when the functional-currency statements of a foreign subsidiary are translated to the group reporting currency. These do not flow through P&L; they accumulate in the Cumulative Translation Adjustment in equity per IAS 21 / ASC 830. The CTA is realised (moved to P&L) only when the subsidiary is sold or substantially liquidated.

**Hyperinflation accounting** (IAS 29 / ASC 830-10) is triggered when a country's cumulative three-year inflation approaches 100%. The historical instance most relevant to SalisAuto's footprint is Egypt during the 2022–2024 currency stress (Egypt did not formally qualify as hyperinflationary but came near). Ethiopia, Argentina, and Lebanon are countries where IAS 29 is in play. If a SalisAuto country operation qualifies, the local books are restated to a constant-purchasing-power basis before translation to USD. The CFO maintains a watch list.

**Cross-currency intercompany transactions** between SalisAuto group entities (e.g., the KSA entity charging the UAE entity a management fee, or a technology licence) require transfer-pricing documentation and accounting that recognises the intercompany position in each entity's books with consistent FX treatment.

## 11. Use Cases

**Use case 1 — UAE customer pays an AED invoice.** The customer pays AED 1,500 by bank transfer; Mashreq Bank settles to the UAE entity's AED account. The accounting recognises AED 1,500 cash, releases AED 1,500 from accounts receivable, books no FX gain/loss because the entity functional currency is AED.

**Use case 2 — A passport-mode customer in UAE pays a SAR-equivalent invoice in AED.** The KSA entity issued an invoice with `issue_amount=AED 1500, functional_equivalent=SAR 1530` (at AED-SAR cross-rate). The customer pays AED 1,500 to the KSA entity's AED suspense account; treasury converts AED to SAR via Banque Saudi Fransi at a realised rate that produces SAR 1,528. The accounting books SAR 1,528 cash, releases SAR 1,530 receivable, and recognises a SAR 2 FX loss.

**Use case 3 — Egyptian distributor remits USD share.** The distributor invoiced customers EGP 50,000 in the month; collected via Fawry; remitted SalisAuto's contractual USD share at the distribution-agreement rate. SalisAuto receives USD 1,200 in its USD account. The accounting books USD 1,200 distributor-receivable settlement. SalisAuto does not see EGP on its books; the FX risk was absorbed by the distributor.

**Use case 4 — Bookkeeper finds an FX rate variance.** A SAR-AED rate stamped on an invoice differs from the rate applied at settlement by 2%. The bookkeeper consults the FX-rate audit log; identifies that the OANDA rate was stale at issuance; documents the variance and the realised FX loss; CFO reviews and signs off.

**Use case 5 — Auditor requests rate-source evidence.** The audit team requests evidence of FX rates used for the Q3 close. The CFO provides the `fx_rate` table extract showing all rates retrieved during the period from OANDA, Bloomberg, SAMA, and CBUAE, with timestamps and metadata. The audit accepts.

## 12. Related Topics and Adjacent Documents

- `00_theme_overview.md` — the parent expansion framework.
- `02_mena_expansion.md` — FX risk on MENA currencies in depth.
- `05_country_compliance_roadmap.md` — tax authority requirements for FX-rate sourcing on cross-border invoices.
- `07_channel_strategy_by_country.md` — distributor and JV agreements as FX-risk-transfer mechanisms.
- Theme 10 (Risk Management) — financial risk and FX management.
- Theme 11 (Audit & Compliance) — auditor expectations on FX evidence.

## 13. Sources

- ISO 4217 currency code standard.
- IAS 21 The Effects of Changes in Foreign Exchange Rates.
- IAS 29 Financial Reporting in Hyperinflationary Economies.
- ASC 830 Foreign Currency Matters (US GAAP equivalent).
- OANDA Rates API documentation; Bloomberg FX Plus product documentation.
- SAMA, CBUAE, CBE, CBK, CBN published rate-fixing methodologies.

## 14. Audiences

- **Engineering — Backend, Data, Billing** — implementing the storage and conversion patterns.
- **CFO and Finance** — owners of the multi-currency reporting and translation policy.
- **Treasury** — FX-rate sourcing and hedging.
- **External Auditors** — evidence trail for FX rates and translation.
- **Tax-Tech engineering** — invoice-template rates and tax-authority requirements.
- **Country Managers** — understanding which currency they operate in and how it rolls up.

---

## Appendix A — The Money Type — Engineering Conventions in Detail

The application-layer `Money` type carries operational invariants beyond the simple immutability discussed in section 2. The full set of conventions is:

**Construction.** Money values must be constructed with both an integer amount in minor units and an ISO 4217 currency code. Convenience constructors that accept "1234.56" string forms parse strictly using the currency's known exponent — `Money.from_string("100.00", "BHD")` returns a Money of 100000 minor units (because BHD exponent is 3, the parser pads with one zero); `Money.from_string("100.000", "BHD")` returns the same value; `Money.from_string("100.0000", "BHD")` raises a `PrecisionMismatchError` because the input has more precision than the currency supports.

**Arithmetic.** Addition and subtraction require matching currencies; mixing raises `CurrencyMismatchError`. Multiplication by an integer or a precise-decimal scalar is permitted (e.g., a 5% tax multiplier on a Money). Division by an integer is permitted but produces a remainder that the caller must explicitly handle — Money cannot be silently rounded by division. The "Foemmel's Conundrum" allocation pattern (distributing 100 minor units across three buckets without losing pennies) is provided as a utility method.

**Comparison.** Equality requires matching currency and amount. Ordering (<, >) requires matching currency; raises if currencies differ. A `Money.zero(currency)` factory provides the additive identity per currency.

**Serialisation.** Money serialises to JSON as `{"amount": 12345, "currency": "SAR"}` — the integer minor-unit form, never a decimal. The display-formatting layer is separate and is invoked at presentation time.

**Persistence.** ORM mappers (SQLAlchemy in the Python backend; Sequelize/Prisma in the Node.js services) map Money to the `(amount bigint, currency char(3))` column pair. Composite indices are created on `(currency, amount)` for currency-bounded queries.

**Display.** Display formatting uses ICU MessageFormat or PHP-intl-style functions: `money.display("ar-SA")` returns "1.234,56 ر.س"; `money.display("en-US")` returns "SAR 1,234.56". The display formatter respects locale, currency, and presentation preferences.

These conventions are enforced through static analysis (mypy/pyright type stubs that prevent monetary primitives from being used as raw numbers), linter rules that reject `float(money_amount)` and similar coercions, and code-review checklists that flag any monetary handling in PRs.

## Appendix B — FX-Rate Pipeline Operational Details

The FX-rate pipeline runs as a set of scheduled jobs in the SalisAuto data infrastructure. The jobs are owned by the Data Engineering team with operational oversight from Treasury.

**Job: OANDA rates fetch.** Runs every 15 minutes during business hours (Sunday 06:00 AST to Thursday 18:00 AST plus reduced cadence on weekends). Calls the OANDA Rates API for the supported currency pairs (SAR/USD, AED/USD, BHD/USD, ... and the cross-rates needed for the GCC-and-MENA cross-pairs). Persists into the `fx_rate` table with `source = 'oanda'` and `rate_type = 'market'`.

**Job: Central-bank rates fetch.** Runs once daily after each central bank's fixing. SAMA at 11:00 AST; CBUAE at 12:00 GST; CBE at 13:00 EET; CBK at 11:30 AST (Kuwait); CBN's official-rate publication daily. Persists with `source = 'sama' | 'cbuae' | 'cbe' | 'cbk' | 'cbn' | ...` and `rate_type = 'central_bank'`.

**Job: Cross-validation.** Runs every 60 minutes during business hours. Compares the latest OANDA rate against the latest cross-check source (XE or Wise) for each pair. Flags any deviation above 1% to the Treasury dashboard.

**Job: Stale-rate watchdog.** Runs every 30 minutes. Checks the freshness of rates per pair. Alerts the on-call data engineer if any active pair has no fresh rate for more than 90 minutes.

The pipeline emits Prometheus metrics that the SRE team watches as part of the standard observability dashboards. Rate-pipeline failures escalate to the CFO if not resolved within 4 hours during a business day.

## Appendix C — Statutory Rate Sourcing per Jurisdiction

Each tax authority specifies which FX rate must be used for cross-border transactions for VAT and CIT purposes. The published rules:

- **KSA / ZATCA** — the SAMA daily fixing for the date of supply is the primary rate. For invoices issued in a foreign currency, the SAR-equivalent on the invoice must be calculated at the SAMA fixing for the invoice date.
- **UAE / FTA** — the CBUAE daily exchange rates are the primary rate. Invoices may also use other commercially-reasonable rates with documentation.
- **Bahrain / NBR** — the CBB rates for tax computation.
- **Egypt / ETA** — the CBE daily rate. For e-invoicing, the rate must be specified in the invoice metadata.
- **Jordan / ISTD** — the Central Bank of Jordan rate.
- **Kenya / KRA** — the CBK rate of the transaction date.

The invoicing engine sources the appropriate central-bank rate via the FX pipeline and stamps it onto each cross-border invoice. The stamp is permanently archived so that, in the event of an audit years later, the rate used can be reproduced and verified against published historical rates.
