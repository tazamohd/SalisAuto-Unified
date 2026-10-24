# Theme 8.W2.7 — Egypt Market Entry Deep-Dive

> **The Egypt country-entry operating manual.** This document is the executive playbook for SalisAuto / SLIS-GMS establishing presence in the Arab Republic of Egypt. It covers the General Authority for Investment (GAFI) and the Suez Canal Economic Zone (SCZONE) free-zone options, the chronic Egyptian Pound (EGP) currency volatility and its operational implications, the payment-rail infrastructure dominated by Fawry and InstaPay, the labour-law framework under Law 12 of 2003 and the social-insurance regime under Law 148 of 2019, and the realistic market sizing for automotive software in a market of 110 million people with USD 380 billion GDP.

---

## Executive Summary

Egypt is SalisAuto's largest-population GCC-adjacent expansion target and the natural bridge to North Africa. The population (110 million), GDP (USD 380 billion at official rate, lower at parallel rate), automotive parc (10–12 million vehicles), and engineering-talent pool (largest in MENA after India-Pakistan) create a strategically attractive market. However, the operational reality is dominated by currency volatility — the EGP has devalued from 7.5 to 49+ per USD between 2016 and 2024, with three sharp step-downs — and by hard currency repatriation friction. The recommended structure is a GAFI-licensed Egyptian Joint Stock Company (شركة مساهمة) or an LLC in the Investment Zone or the Free Zone of Nasr City, with revenue invoiced in USD where customer contracts permit, and an EGP operational account at HSBC Egypt or CIB (Commercial International Bank) paired with a USD account for FX-protected receivables. Total first-year setup cost: EGP 1.8M–3.5M (USD 35K–70K depending on FX timing). Annual ongoing cost ex-payroll: EGP 1.2M–2.4M (USD 24K–48K). Time to operational status: 14–22 weeks.

---

## Table of Contents

1. Egypt Market Sizing and Strategic Rationale
2. Regulatory Landscape — GAFI, SCZONE, Central Bank
3. Entity Setup — Free Zone vs Investment Zone vs Onshore
4. Currency Volatility and FX Management
5. Banking and Payment Rails — CIB, HSBC, Fawry, InstaPay
6. Tax Structure — CIT, VAT, Withholding
7. Labour Law and Hiring
8. Go-To-Market and Risk Register
9. Use Cases — Realistic Egypt Entry Decisions
10. Related Topics and Adjacent Documents
11. Sources
12. Audiences

---

## 1. Egypt Market Sizing and Strategic Rationale

Egypt is the most populous Arabic-speaking country at 110 million people, with a GDP of approximately USD 380 billion at official exchange rates and a working-age population of 65 million. The automotive parc is 10–12 million vehicles, the largest in MENA after Iran and Turkey, with approximately 220,000 new-vehicle sales annually (a market depressed from 2016 highs by currency devaluation and import restrictions). The dealer network is led by Ghabbour Auto (Hyundai, Mazda, Chery, Geely), GB Auto Group (assembly and distribution), Al-Mansour Automotive (Chevrolet, Opel, GMC), International Group for Modern Industries (Suzuki, Isuzu), Egyptian Automotive and Trading Company (Toyota), Al-Kasrawy (Ford, Hyundai), and BAVARIAN Auto Group (BMW). The market is unique in MENA for its mix of domestic vehicle assembly (Hyundai, Chevrolet, Nissan, Mercedes-Benz commercial vehicles, Suzuki) and import distribution.

The automotive-services software market is estimated at USD 35–50 million annually, smaller than the population would suggest because of currency-driven IT-budget compression and the prevalence of in-house and pirated software. However, the market is growing at 18–22% CAGR as the government pushes digitisation (Egypt Vision 2030, "Decent Life" initiative, the move toward e-invoicing mandated by the Egyptian Tax Authority through the Egyptian Tax Portal) and as dealer groups professionalise to compete with the post-COVID online used-car platforms (Hatla2ee, Contactcars, ElMowafak).

The strategic rationale for Egypt is fourfold: (1) talent arbitrage — Egyptian software engineers cost USD 1,200–2,800 per month fully-loaded, vs USD 4,500–9,500 in Dubai, with strong English proficiency and a culture of remote work since COVID; (2) population scale — 110 million addressable consumers and the largest aftermarket in Arabic-speaking Africa; (3) regional bridge — Cairo is the natural hub for Libyan, Sudanese, and Levantine business that cannot be efficiently served from Dubai; (4) North Africa platform — Egypt is the lowest-friction entry to Algeria, Morocco, and Tunisia given language and cultural alignment.

## 2. Regulatory Landscape — GAFI, SCZONE, Central Bank

The Egyptian regulatory environment is the most complex in the SalisAuto expansion footprint, with overlapping authorities and frequent rule changes. Key actors:

**General Authority for Investment and Free Zones (GAFI).** GAFI is the primary regulator for foreign direct investment under Investment Law 72 of 2017. GAFI licenses three regimes: (i) the Inland Investment Zones (industrial zones operated under GAFI supervision in specific governorates); (ii) the Public Free Zones (Nasr City, Alexandria, Port Said, Damietta, Ismailia, Suez, Shebin El-Kom); and (iii) the Private Free Zones (single-project free-zone status for individual investors). Investment Law 72 provides tax incentives (50% reduction in CIT for Zone A projects in Upper Egypt), customs exemptions, and ownership guarantees.

**Suez Canal Economic Zone (SCZONE).** SCZONE is a separate regulatory regime under Law 83 of 2002, governing the Ain Sokhna, East Port Said, West Qantara, and Suez ports. SCZONE offers more favourable tax (some zero-CIT periods), customs treatment as outside-Egypt customs territory, and a one-stop-shop. For SalisAuto's SaaS use case, SCZONE is over-engineered (it is designed for export manufacturing) but mentioned for completeness.

**Central Bank of Egypt (CBE).** The CBE regulates banking, FX, and payment systems. CBE's foreign-exchange regulations are the single most important Egypt regulatory consideration: hard currency for dividend repatriation, import payments, and royalty remittance is allocated through a documented banking process that has been intermittently constrained since 2016. The March 2024 floating-rate transition has eased but not eliminated these constraints.

**Egyptian Tax Authority (ETA).** ETA administers corporate income tax (22.5%), value-added tax (14%), withholding tax (5% on services, 20% on royalties), and the e-invoicing system (mandatory for B2B transactions since 2021).

**Ministry of Manpower and Migration.** Administers labour law, work permits for foreigners, and the social-insurance system jointly with the National Organization for Social Insurance (NOSI).

## 3. Entity Setup — Free Zone vs Investment Zone vs Onshore

```
EGYPT ENTITY OPTIONS
                        │ Onshore LLC │ Investment Zone │ Public Free Zone │
────────────────────────┼─────────────┼─────────────────┼──────────────────┤
Foreign ownership       │ 100%        │ 100%            │ 100%             │
Min. capital (EGP)      │ 50,000      │ 250,000         │ USD 50,000       │
CIT rate                │ 22.5%       │ 22.5% (50% disc │ 0% on export rev │
                        │             │ in Zone A)      │ 22.5% on local   │
VAT                     │ Yes 14%     │ Yes 14%         │ Yes on local sales│
Customs                 │ Standard    │ Standard        │ Exempt FZ goods  │
Setup time (weeks)      │ 8–12        │ 12–18           │ 14–22            │
Annual licence (EGP)    │ 5K–15K      │ 25K–60K         │ 50K–150K         │
Repatriation friction   │ High        │ Medium-High     │ Lower            │
Substance requirement   │ Office+Staff│ Office+Staff    │ Office in zone   │
```

**Onshore LLC (شركة ذات مسؤولية محدودة).** A standard Egyptian LLC licensed via GAFI's one-stop-shop. 100% foreign ownership permitted in software activities under Investment Law 72. Minimum capital of EGP 50,000 (USD 1,000–1,200 at current rate). Setup involves: name reservation at GAFI, articles of association, deposit of capital at a CBE-approved bank, tax registration at ETA, commercial registration at the Commercial Register, social insurance registration at NOSI, e-invoicing registration. Timeline: 8–12 weeks. Audit by a registered Egyptian auditor mandatory annually. **Recommended primary path for SalisAuto.**

**Investment Zone LLC.** Same legal form as onshore LLC but located in a GAFI-designated Investment Zone (e.g., Smart Village outside Cairo, ITIDA-affiliated technology parks). Provides tax incentives for projects in Zone A (Upper Egypt) but Smart Village is Zone B (no automatic CIT discount). The benefit is operational: Smart Village provides high-quality office infrastructure, reliable power, and a concentration of tech firms (Vodafone, Etisalat by e&, Orange Egypt, Microsoft Egypt, IBM Egypt, ITWorx). **Recommended secondary path** for premium credibility.

**Public Free Zone LLC.** Located in Nasr City Free Zone, Alexandria, or similar. Provides 0% CIT on export revenue (defined as revenue from non-Egyptian customers), customs exemption, and easier hard-currency repatriation. The constraints are: physical presence within the free zone, restrictions on local-market sales (technically requires the FZ entity to sell through an Egyptian distributor for local revenue, with CIT applying), and ongoing reporting to GAFI's FZ administration. For SalisAuto, attractive only if Egypt-based development serves regional/global customers with majority non-Egyptian revenue.

## 4. Currency Volatility and FX Management

The Egyptian Pound (EGP) has been the most volatile major MENA currency over the past decade:

```
EGP/USD HISTORICAL TRAJECTORY
2010: ~5.6     | Pre-revolution
2014: ~7.1     | Post-revolution stabilisation
Nov 2016: ~18  | IMF programme floating (from 8.8 fixed)
2020: ~15.7    | COVID-stabilised
Mar 2022: ~18  | Russia–Ukraine war impact
Oct 2022: ~24  | Second devaluation
Jan 2023: ~30  | Continued slide
Mar 2024: ~49  | Third floating (IMF Extended Fund Facility)
2025: ~50–52   | Managed float
```

The operational implications are severe:

(1) **Pricing strategy.** SalisAuto must price either in USD with EGP conversion at invoice date (preferred for technology contracts where customers accept FX adjustment) or in EGP with a 6-month indexation clause. Pure EGP fixed-price multi-year contracts are uninvestable.

(2) **Receivables management.** Even with USD invoicing, customer payment in EGP at conversion creates timing risk between invoice date and payment date (typically 60–90 days). DSO management is operationally critical; 90+ days DSO with a 15–25% depreciation in that window erodes margins.

(3) **Hard-currency repatriation.** Dividends, royalties, and intercompany loan repayments require CBE approval and bank allocation of USD. In tight-FX periods (2022, 2023), queues of 3–9 months were common. The 2024 floating regime has eased but not eliminated this.

(4) **Hedging.** Forward FX contracts in EGP are illiquid and expensive. The practical hedge is to keep EGP balances minimal (sweep operating cash above 30-day requirement into USD), invoice in USD where possible, and minimise EGP receivables exposure.

(5) **Compensation impact.** Local-staff compensation must be indexed to USD or to inflation; CPI in Egypt was 33% in 2023. Annual reviews must include explicit FX/inflation adjustments to retain talent.

## 5. Banking and Payment Rails — CIB, HSBC, Fawry, InstaPay

**Primary banking — Commercial International Bank (CIB).** CIB is the largest private bank in Egypt and the most foreign-investor-friendly. Account opening for a GAFI-incorporated LLC requires: incorporation certificate, articles of association, tax card, commercial register extract, MoA, board resolution, KYC on UBOs and signatories, lease agreement, source-of-funds documentation. Timeline: 4–8 weeks. CIB offers EGP, USD, EUR, and GBP accounts; the USD account is the primary receivables account for SalisAuto.

**Secondary banking — HSBC Egypt.** HSBC Egypt provides reliable correspondent banking for international flows and is the preferred bank for foreign-parent intercompany flows. Higher KYC bar but cleaner cross-border operations.

**Alternative — National Bank of Egypt (NBE) or Banque Misr.** State-owned, larger branch network, slower process. Generally avoided for foreign-investor LLCs unless required for government customer flows.

**Payment rails for B2B collections.** Egyptian B2B collections operate through several channels: (i) traditional bank transfers via the EFT/SWIFT network — 1–3 day settlement, used for large invoices; (ii) Fawry — the dominant B2C/B2B bill-payment network with 250,000+ retail collection points, increasingly used for B2B receivables under EGP 50,000; (iii) InstaPay — the CBE-launched real-time interbank payment system (2022), modeled on India's UPI, supporting instant transfers up to EGP 70,000 per transaction; (iv) Meeza — the national debit card scheme; (v) cheques — still widely used in B2B, often post-dated. SalisAuto's collections operations should accept bank transfer, Fawry, and InstaPay; cheques are accepted only from established customers.

**E-invoicing.** Mandatory since 2021 for B2B transactions. Invoices must be issued through ETA's Egyptian Tax Portal in JSON format with QR code, real-time validation, and unique invoice ID. SalisAuto's billing system must integrate with the ETA e-invoicing API or use a certified intermediary.

## 6. Tax Structure — CIT, VAT, Withholding

**Corporate Income Tax.** 22.5% standard rate on taxable income, computed under Egyptian Accounting Standards (broadly IFRS-aligned). Quarterly estimated payments; annual return due 4 months after fiscal year-end. Loss carry-forward 5 years. R&D super-deduction (200%) available with documentation.

**Value Added Tax.** 14% standard rate; 5% for some specified goods/services. Mandatory registration threshold EGP 500,000 annual turnover. Monthly VAT returns. Input VAT recoverable.

**Withholding tax.** 5% on cross-border services (e.g., parent-company management fees paid from Egypt entity to UAE entity), 20% on royalties, 10% on dividends paid abroad (reducible under tax treaties; Egypt has DTTs with UAE, KSA, France, Germany, UK, US). Egypt–UAE treaty provides 0–5% on dividends and 10% on royalties depending on structure.

**Stamp duty.** 0.4% on bank balances quarterly; 0.05–2% on various contracts. Annual financial impact: typically EGP 5K–25K depending on cash balances.

**Social insurance.** Employer contributes 18.75% on capped salary base; employee 11%. Salary cap EGP 12,600/month (2024). Total employer cost adder ~17% on cash compensation up to cap, ~9% blended on senior salaries above cap.

## 7. Labour Law and Hiring

**Labour Law 12 of 2003** governs Egyptian employment. Key features: (i) written employment contract required, in Arabic, registered with the Manpower office; (ii) maximum 6-month probation; (iii) annual leave 21 days (15 in first year, 30 after 10 years); (iv) sick leave generous (180 days at varying pay); (v) termination requires cause or significant payout (2 months' salary per year of service for unfair dismissal); (vi) end-of-service gratuity baked into pension system rather than employer-paid lump sum (different from UAE).

**Foreign workers.** Limited to 10% of headcount (with some exceptions for specialised technical roles). Work permits issued by Ministry of Manpower, renewable annually. Foreign tech talent (typically expat returning Egyptians or regional hires) is feasible but adds 6–10 weeks to time-to-productivity.

**Compensation benchmarks (Cairo, 2025).** Junior Software Engineer: EGP 25K–45K monthly (USD 500–900). Mid Engineer: EGP 50K–90K (USD 1,000–1,800). Senior Engineer: EGP 90K–160K (USD 1,800–3,200). Engineering Manager: EGP 150K–280K (USD 3,000–5,600). Country Manager: EGP 350K–600K (USD 7,000–12,000). Loaded cost adder ~17% (employer social insurance, training fund, work-injury). Cost arbitrage vs UAE: 60–75% lower for equivalent skill.

**Talent risks.** Egyptian senior tech talent is highly mobile — 30–45% annual churn is common as engineers move to remote international roles paying in hard currency. Retention requires USD-indexed compensation, equity participation, or RSUs.

## 8. Go-To-Market and Risk Register

**Customer segmentation.** Tier-1 dealer groups (Ghabbour, GB Auto, Al-Mansour, IGMA, EATC): centralised IT, multi-year EGP 8M–25M contracts. Tier-2 distributors: EGP 2M–6M. Independents and aftermarket workshops: long tail, EGP 200K–800K. Government fleet (Ministry of Interior, Egypt Post, Egypt Air ground fleet): tender-based, EGP 15M–50M.

**Risk register.**

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| EGP devaluation step | High | High | USD invoicing; sweep EGP to USD; price indexation |
| Hard currency repatriation queue | Medium | High | Minimise dividends; intercompany services pricing |
| Government tender corruption/delays | Medium | Medium | Partner with reputable system integrator; compliance officer |
| Talent flight to remote intl | High | Medium | USD-indexed comp; equity; senior career path |
| Regulatory rule change (tax, e-inv) | High | Low | Quarterly tax advisor; e-invoicing certified vendor |
| Political instability | Low–Med | High | Cap Egypt at 20% of group revenue; insurable risk |

## 9. Use Cases — Realistic Egypt Entry Decisions

**Use Case 1 — GAFI LLC with Egyptian development team serving GCC.** SalisAuto incorporates a GAFI LLC in Smart Village, hires 12 engineers and 3 customer support staff. The Egypt entity does not sell to Egyptian customers initially; instead it invoices the UAE entity for development services at cost-plus-12% under an intercompany services agreement. CIT applies to the 12% margin. Hard-currency repatriation is via the services-fee mechanism, smoother than dividends.

**Use Case 2 — Egypt local-market entry via dealer-group anchor.** After Year 2 of dev-only operations, SalisAuto pursues Ghabbour Auto as an Egypt local-market anchor customer. EGP 18M ARR contract priced in USD with EGP conversion. Egypt entity registers for VAT, sets up e-invoicing, and serves Ghabbour. Hard-currency receivables of 90 days managed via USD invoicing.

**Use Case 3 — Nasr City Free Zone for export-only operations.** Hypothetical alternative entry: SalisAuto incorporates in Nasr City Public Free Zone. 0% CIT on export revenue allows fully tax-efficient regional development hub. Constraint: cannot serve Egyptian customers without restructuring or distributor model. Selected if Egypt revenue is intentionally deferred to Year 3+.

## 10. Related Topics and Adjacent Documents

- `01_treasury_multi_currency_ops.md` — EGP/USD treasury operations
- `02_per_country_legal_entities.md` — entity structure overview
- `03_country_specific_payroll.md` — Egypt payroll under NOSI
- `04_country_manager_playbook.md` — Egypt Country Manager role
- `05_country_marketing_localization.md` — Arabic localisation

## 11. Sources

- Investment Law No. 72 of 2017 (Egypt)
- Law No. 83 of 2002 (Suez Canal Economic Zone)
- Labour Law No. 12 of 2003
- Social Insurance Law No. 148 of 2019
- Income Tax Law No. 91 of 2005 (as amended)
- VAT Law No. 67 of 2016
- Central Bank of Egypt FX Regulations 2024
- ETA E-Invoicing Mandate Notification 2020

## 12. Audiences

- **CEO / Founders**: strategic rationale and risk appetite
- **CFO**: currency risk, repatriation, tax structure
- **General Counsel**: GAFI compliance, labour law
- **Egypt Country Manager**: operational playbook
- **HR Director**: hiring, retention, NOSI
- **Treasury Team**: FX hedging, USD invoicing operations
