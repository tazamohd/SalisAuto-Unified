# SalisAuto Insurance Coverage Strategy

## Executive Summary

Insurance is the financial-risk-transfer layer of SalisAuto's resilience programme. The Business Continuity Plan tries to prevent harm; insurance acknowledges that some harm will happen anyway and ensures the company's balance sheet survives it. This document codifies SalisAuto's insurance portfolio — the policies, the limits, the sublimits, the exclusions, the deductibles, the broker relationships, and the claims process — for cyber insurance, errors and omissions (E&O / Tech E&O), directors and officers (D&O), business interruption, employment practices liability (EPLI), commercial general liability (CGL), property, and the specialty coverages that round out the programme. It explains the methodology by which the CFO and CISO size the limits (loss-event modelling, peer benchmarking, regulator expectation), the cycle by which the broker is selected and rotated, the discipline by which premiums are optimised year-on-year through favourable loss experience and risk-control evidence, and the operational integration with the DR runbooks and crisis-communications plan. Insurance is treated as a programme, not an annual procurement; the CFO is accountable, the CISO is the technical sponsor, the CEO signs the binding documents, and the board reviews the portfolio annually. Coverage is built to be claim-paying — the cheap policy that won't pay is the most expensive purchase a company can make.

## Table of Contents

1. Insurance as a Resilience Programme Layer
2. Coverage Portfolio Overview
3. Cyber Insurance Deep Dive
4. Errors & Omissions / Technology E&O
5. Directors & Officers (D&O)
6. Business Interruption & Property
7. Other Coverages (EPLI, CGL, Crime, K&R)
8. Coverage Analysis Methodology
9. Broker Selection & Management
10. Claims Process
11. Premium Optimisation
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Insurance as a Resilience Programme Layer

### 1.1 Where insurance fits

Insurance is not a substitute for prevention or recovery; it is the residual-risk transfer layer that operates when prevention has failed and recovery has costs that exceed the company's capacity to absorb. The resilience programme is layered:

```
+--------------------------------+
|   Prevention controls          |   <- BCP, DR, security, training
+--------------------------------+
|   Detection & response         |   <- SIEM, IR, tabletops
+--------------------------------+
|   Recovery & continuity        |   <- Runbooks, alt sites, vendor BCP
+--------------------------------+
|   FINANCIAL RISK TRANSFER      |   <- Insurance (this document)
+--------------------------------+
|   Acceptance of residual risk  |   <- Risk register, executive sign-off
+--------------------------------+
```

A material insurable event triggers both the relevant DR runbook (for operational recovery) and the relevant policy claim (for financial recovery). The two must be coordinated; the broker, the breach coach, and the CISO are the bridge.

### 1.2 The first-call discipline

Most insurance claims are weakened or denied because the insured failed to involve the insurer early. SalisAuto's standing rule is that for any potentially-insurable incident:

- The broker is called within 1 hour of incident declaration
- The breach coach (provided under the cyber policy) is engaged before any forensic step
- All costs from T+0 are tracked for claim
- No public statement is issued until the broker confirms it is consistent with policy obligations

### 1.3 Annual cycle

| Month | Activity |
|-------|----------|
| Jan | Loss-experience review; market scan; renewal strategy |
| Feb | Broker RFI (if rotation year); peer benchmarking |
| Mar | Submissions drafted; risk-control evidence assembled |
| Apr | Renewal submission filed (90+ days before expiry) |
| May | Underwriter Q&A; mid-cycle adjustments |
| Jun | Quotes received; CFO and CISO review |
| Jul | Renewal bound; policy documents executed |
| Aug | Coverage briefing to executive team |
| Sep | Tabletop incorporating claim simulation |
| Oct | Mid-year loss review |
| Nov | Coverage adequacy review |
| Dec | Board presentation of programme |

SalisAuto's primary policy year runs August to August, aligned to fiscal year and insurance market cycle considerations.

---

## 2. Coverage Portfolio Overview

### 2.1 Current portfolio summary

| Policy | Carrier | Limit | Deductible | Premium | Renewal |
|--------|---------|-------|------------|---------|---------|
| Cyber + Tech E&O combined | Beazley (lead) + Chubb (excess) | USD 10M | USD 100k | USD 145k | Aug |
| D&O | AIG | USD 5M | USD 25k | USD 38k | Aug |
| Commercial General Liability (KSA) | Tawuniya | SAR 5M | SAR 25k | SAR 22k | Aug |
| Property — Riyadh HQ | Bupa Arabia | SAR 12M | SAR 50k | SAR 18k | Aug |
| Property — Jeddah HQ | Bupa Arabia | SAR 8M | SAR 50k | SAR 12k | Aug |
| Business Interruption | Bupa Arabia | SAR 15M / 12 mo | 72 hr waiting | SAR 28k | Aug |
| Crime (Fidelity) | AIG | USD 2M | USD 25k | USD 12k | Aug |
| Employment Practices Liability | AXA Gulf | SAR 3M | SAR 25k | SAR 18k | Aug |
| Workers' Compensation | GOSI (mandatory) | per regs | n/a | per regs | n/a |
| K&R (Kidnap & Ransom) | AIG | USD 5M | n/a | USD 6k | Aug |

**Total annual premium (consolidated):** approx USD 280k (including SAR conversions). Premium-to-revenue ratio approx 0.6% — at the lower end for an enterprise SaaS handling regulated data.

### 2.2 Coverage layering

The cyber and Tech E&O coverage is layered:

```
USD 10M -+- Chubb excess layer       (USD 5M xs USD 5M)
         |
USD 5M  -+- Beazley primary layer
         |
USD 100k retention (deductible)
```

Layering reduces total premium versus a single carrier writing the full limit and gives optionality to add a third layer in future years.

### 2.3 What sits outside insurance

- Voluntary customer SLA credits (cheaper to absorb than to insure)
- Branch operating losses below SAR 100k (absorbed)
- ZATCA penalties unless tied to cyber event (limited insurability)
- Reputational damage beyond what policies cover

---

## 3. Cyber Insurance Deep Dive

### 3.1 What cyber covers

The cyber policy is the most important policy for SalisAuto. It covers, in summary:

| Coverage section | What it pays for |
|------------------|------------------|
| Breach response | Forensics, breach coach, customer notification, credit monitoring, PR |
| Cyber business interruption | Lost income during a covered cyber event |
| Cyber extortion | Ransom (subject to law/sanctions); negotiator costs |
| Regulatory defence & fines | Defending regulator actions; fines where insurable |
| Privacy liability | Third-party claims arising from a privacy event |
| Network security liability | Third-party claims from a security event |
| Media liability | Defamation/IP arising from digital content |
| PCI fines & assessments | Card-brand fines (sublimited) |
| Reputation harm | Limited; sublimited |
| Bricking | Hardware rendered useless by cyber event |

### 3.2 Sublimits

Sublimits matter as much as the headline limit. SalisAuto's cyber programme sublimits are:

| Sublimit | Amount | Notes |
|----------|--------|-------|
| Cyber extortion / ransom | USD 5M | Will not pay sanctioned actors |
| Reputation harm | USD 1M | Capped by carrier |
| PCI fines & assessments | USD 2M | Capped by carrier |
| Regulatory fines | USD 3M | Insurable where law permits |
| Bricking | USD 500k | Rarely triggered |
| Voluntary shutdown | USD 1M | If triggered to limit larger loss |
| Hardware replacement | USD 500k | Subject to depreciation |
| Crypto-jacking | USD 250k | Compute costs |
| System failure (non-malicious) | USD 2M | Operator error coverage |

### 3.3 Exclusions

Every cyber policy has exclusions. SalisAuto's policy excludes:

- War (including cyber war) — but the policy includes affirmative carve-back for state-affiliated criminal attacks where attribution is not established
- Infrastructure failure beyond SalisAuto's control (e.g. AWS outage) — except where SalisAuto incurs covered costs
- Prior known incidents — anything reported before binding
- Bodily injury and property damage — covered by other policies
- Intentional acts by insureds
- Patent infringement
- Securities violations
- Bodily injury or death

Each exclusion is reviewed annually against current threat landscape; carve-backs are negotiated where material.

### 3.4 Retention

The cyber retention is USD 100k. This is the floor amount SalisAuto absorbs before the policy responds. Below the retention, the company self-funds incident costs. Above the retention, the policy pays.

The retention has a "waiting period" component for business interruption — the first 12 hours of any covered BI event are not paid; coverage begins at hour 13. This shapes the response: the IC's first priority is recovery within 12 hours where possible.

### 3.5 Reporting obligations

Failure to report on time is the leading cause of denied cyber claims. SalisAuto's obligations:

- **Notice of incident** — within 30 days of discovery (policy language); practice is within 1 hour
- **Notice of claim** — within 30 days
- **Consent before retaining counsel/forensics** — broker pre-approved list eliminates this friction
- **Cooperation** — full and ongoing
- **Subrogation preservation** — do not waive third-party rights

### 3.6 Panel providers

The cyber policy provides access to a panel of approved vendors at pre-negotiated rates. SalisAuto's panel:

| Service | Provider |
|---------|----------|
| Breach coach (privileged legal) | Wilmer Hale / regional firm |
| Forensics | Mandiant |
| Notification services | Epiq |
| Credit / identity monitoring | Experian |
| Public relations | Edelman |
| Cyber extortion negotiation | Coveware |

All providers are pre-engaged via the broker; using off-panel providers requires consent.

### 3.7 Cyber-specific exclusions to watch

Three exclusions deserve particular attention because they have caused real disputes in the market:

- **Widespread event exclusion** — some policies exclude losses arising from a "widespread cyber event" (mass-impact threat actor like a NotPetya equivalent). SalisAuto's policy has this exclusion but with a USD 2M sublimit carve-back.
- **Acts of war** — the war exclusion has been used to deny claims tied to state-affiliated actors; SalisAuto's carve-back limits this denial to events where state attribution is officially established.
- **Failure to maintain controls** — the policy requires that stated security controls (MFA, EDR, backups, etc.) are maintained. Failure to do so can void coverage. The CISO attests annually.

---

## 4. Errors & Omissions / Technology E&O

### 4.1 What Tech E&O covers

Tech E&O covers liability arising from SalisAuto's professional services as a software company: failure of the software to perform as warranted, errors in performance, omissions, and negligent acts. It is distinct from cyber:

- A customer sues SalisAuto because a bug caused them to issue incorrect invoices for 3 months → Tech E&O
- A customer's data was leaked via a SalisAuto vulnerability → cyber + privacy liability

Many incidents trigger both; the policies are typically written as a combined cyber + tech E&O package, as SalisAuto's are.

### 4.2 Coverage triggers

- Allegation of failure of professional duty by a third party (customer, end user)
- Allegation of damages (financial or reputational)
- A covered claim is asserted in writing or threatened in writing

### 4.3 Exclusions specific to Tech E&O

- Intentional dishonest acts
- Patent infringement
- Bodily injury / property damage (covered elsewhere)
- Liabilities assumed beyond standard contract (warranty exclusions matter)
- Refund of fees beyond limits set in contract

### 4.4 Contract harmonisation

The customer contract terms and the Tech E&O policy must be harmonised. If the contract caps liability at fees-paid and the policy will pay up to its limits, the contract cap reduces exposure but the policy still responds for the capped amount. If the contract has an unlimited indemnity (e.g. for IP infringement), the policy may not respond fully. The GC reviews customer contracts annually against the Tech E&O policy.

---

## 5. Directors & Officers (D&O)

### 5.1 What D&O covers

D&O coverage protects directors and officers personally from claims arising from their decisions as fiduciaries — and protects the company for amounts it indemnifies them. It is essential for the CEO, COO, CTO, CFO, board directors, and senior executives.

### 5.2 Three-side coverage

| Side | Who is protected | What it pays for |
|------|------------------|------------------|
| A | Individual directors/officers | Personal liability where not indemnified by company |
| B | Company | Reimbursement of company indemnification |
| C | Company entity itself | Securities claims (for public co.) |

SalisAuto, as a private company, has Sides A and B in current form; if it goes public, Side C will be added.

### 5.3 Common triggers

- Investor lawsuit (breach of fiduciary duty)
- Employee suit naming individual executives (overlap with EPLI)
- Regulator enforcement action against named individuals
- Customer suit alleging executive negligence
- Whistleblower / fraud allegations

### 5.4 Sublimits and exclusions

| Item | Position |
|------|----------|
| Insured-versus-insured exclusion | Standard; carve-back for whistleblowers |
| Conduct exclusions | Triggered only by adjudicated final judgment |
| Bodily injury / property damage | Excluded; covered by other policies |
| Bankruptcy preference | Excluded |
| Outside activities | Excluded unless scheduled |
| Side A excess "DIC" | Considered for 2027 — drops in when traditional D&O exhausted |

### 5.5 Why D&O matters for SalisAuto

Two specific drivers in SalisAuto's market:

- **Investor environment** — VC-backed companies in KSA see increasing investor sophistication; founder/CEO actions are scrutinised; D&O is the protection that allows experienced directors to serve
- **Regulator environment** — NCA, NDMO, and SAMA have increasing personal-liability postures; D&O is the cover that absorbs defence costs

---

## 6. Business Interruption & Property

### 6.1 Property coverage

Property covers physical damage to insured buildings and contents:

- Buildings (or leasehold improvements where SalisAuto is tenant)
- Contents (furniture, equipment, IT hardware)
- Inventory (parts at branch sites)
- Off-site equipment (technician tablets, mobile diagnostic gear)
- Cash on premises

Common perils covered: fire, smoke, water damage, theft (with subjection to crime policy), windstorm, vandalism. Some perils may be excluded or sublimited (e.g. earthquake, flood — relevant in KSA).

### 6.2 Business Interruption (BI)

BI compensates for lost income and continuing expenses during a covered shutdown:

| Component | What it covers |
|-----------|----------------|
| Gross earnings | Lost revenue net of variable costs |
| Continuing expenses | Rent, salaries, etc. that don't stop |
| Extra expenses | Costs to limit BI (alternate location, expedited shipping) |
| Contingent BI | Loss from supplier or customer failure |
| Civil authority | Closure ordered by authority |
| Ingress / egress | Inability to access premises |

### 6.3 SalisAuto's BI calculation

The CFO calculates BI exposure annually:

| Item | Amount (annual) |
|------|-----------------|
| Gross revenue | SAR 95M |
| Variable costs | SAR 30M |
| Insurable gross earnings | SAR 65M |
| Continuing expenses | SAR 20M |
| Required BI limit (12 months) | SAR 65M + 20M = SAR 85M |
| Current BI limit | SAR 15M — **gap** |

The gap is acknowledged. The cyber BI sits separately. The CFO is targeting a 2027 increase to SAR 30M for property BI as the business matures, recognising that catastrophic property loss is low-frequency.

### 6.4 Cyber-related BI

Cyber-triggered BI is covered under the cyber policy, not the property policy. The cyber BI limit (USD 5M of the USD 10M cyber package) is the dominant exposure for SalisAuto given its risk profile.

---

## 7. Other Coverages (EPLI, CGL, Crime, K&R)

### 7.1 Employment Practices Liability (EPLI)

Covers claims by employees for wrongful termination, harassment, discrimination, retaliation, failure to promote, etc. Limits: SAR 3M with SAR 25k retention. Critical given KSA labour-law environment and the company's growing headcount.

### 7.2 Commercial General Liability (CGL)

Covers third-party bodily injury and property damage. Limits: SAR 5M. Important for branch operations where customers and members of the public are on premises.

### 7.3 Crime (Fidelity)

Covers losses from employee dishonesty (theft, embezzlement, electronic crime), social engineering / business email compromise, and forgery. USD 2M limit. The social engineering / BEC cover is increasingly important; many companies have suffered USD 100k–USD 5M wire-transfer fraud incidents.

### 7.4 Kidnap & Ransom (K&R)

Covers ransom payments, negotiator costs, medical, family support, and travel disruption in a kidnap event. USD 5M limit. Travel by executives to certain regions is supported by this cover; the policy includes proactive intelligence and security consultations.

### 7.5 Workers' Compensation

In KSA, this is covered by GOSI under the mandatory framework. SalisAuto pays the contributions; no commercial workers' comp policy is needed for KSA staff. For staff in EU, Manila, and other jurisdictions, local statutory frameworks apply.

---

## 8. Coverage Analysis Methodology

### 8.1 How limits are sized

The CFO and CISO size limits through four parallel methods:

**Method 1 — Loss-event modelling.** For each major insurable scenario, model the probability and severity. Multiply through to expected loss; size limit to cover at least the 95th percentile loss. For cyber, this draws on SalisAuto's risk register and on industry benchmarks (NetDiligence Cyber Claims Study, IBM Cost of Data Breach Report).

| Scenario | 50th-percentile loss | 95th-percentile loss | Limit target |
|----------|---------------------|---------------------|--------------|
| Ransomware (no exfil) | USD 800k | USD 4M | USD 5M minimum |
| Data breach (≤ 100k records) | USD 1.2M | USD 5M | USD 5M minimum |
| Data breach (> 100k records) | USD 3M | USD 12M | USD 10M minimum |
| Tech E&O claim | USD 500k | USD 3M | USD 5M minimum |
| D&O suit | USD 800k | USD 4M | USD 5M minimum |
| Combined catastrophic | USD 4M | USD 14M | USD 15M target by 2028 |

**Method 2 — Peer benchmarking.** What do similarly-sized SaaS companies in KSA (or comparable Gulf markets) carry? The broker provides anonymised benchmarks annually.

**Method 3 — Regulator expectation.** Some regulators specify minimum coverage (SAMA-regulated counterparties; some enterprise customers require evidence of minimum cyber limits). Limits must clear these floors.

**Method 4 — Contract requirements.** Customer master agreements increasingly require minimum insurance with specific clauses (additional insured, primary and non-contributory, waiver of subrogation). Limits must meet contractual obligations.

### 8.2 Where the four methods diverge

Where the methods point to different limits, the higher applies. Today, SalisAuto's cyber limit (USD 10M) is driven by the 95th-percentile catastrophic combined-loss model plus contractual requirements from two enterprise customers; the CISO would target USD 15M by 2028 as the customer base matures.

### 8.3 Risk-control evidence

Coverage availability and pricing depend on what risk controls SalisAuto can evidence. The broker requires annual evidence of:

- MFA on all admin and remote access
- EDR on all endpoints and servers
- Immutable / offline backups
- Patch management cadence
- Vulnerability scanning cadence
- Incident response plan and tabletop programme
- Vendor risk management
- Employee security training

The CISO maintains a "renewal pack" — evidence for each control — refreshed in March each year. Strong evidence reduces premium; gaps invite restrictive endorsements.

---

## 9. Broker Selection & Management

### 9.1 The broker matters

A great broker is a force multiplier: they negotiate, they advocate at claim, they bring market intelligence, they spot coverage gaps, they steer to right-fit carriers. A poor broker procures policies that look cheap and fail at claim.

### 9.2 Selection criteria

| Criterion | Weight | Evidence |
|-----------|--------|----------|
| Cyber depth | High | Number of cyber claims handled per year; named cyber specialists |
| KSA market presence | High | Local team; relationships with Tawuniya, Bupa Arabia, AXA Gulf |
| Global market access | High | Beazley, Chubb, AIG, Lloyd's relationships |
| Claims advocacy track record | Critical | Reference checks with peer companies |
| Service model | Medium | Named account team; response times; quarterly reviews |
| Risk engineering support | Medium | Provides risk-control benchmarking |
| Conflicts of interest | Medium | Disclosure of carrier commissions |

### 9.3 Selection cycle

The broker is RFI'd every 3 years (last: 2024; next: 2027). The CFO leads the RFI; the CISO is technical reviewer; the CEO is approver. The current broker is Marsh — selected for cyber depth, KSA presence, and claims track record.

### 9.4 Annual broker review

Each November, the CFO and CISO meet with the broker to review:

- Programme performance over the past year
- Market trends and pricing outlook
- Claim experience and lessons
- Renewal strategy
- Recommended programme changes
- Service quality

The review is minuted; the minutes feed the board update.

---

## 10. Claims Process

### 10.1 The five steps

```
1. NOTIFY              Broker within 1 hour; carrier per policy notice
2. PRESERVE            Evidence, logs, files; do not destroy anything
3. ENGAGE              Panel providers (breach coach, forensics) under privilege
4. DOCUMENT            Every cost from T+0; standard incident-cost taxonomy
5. SUBMIT & SETTLE     Proof of loss; cooperate with carrier review
```

### 10.2 Cost taxonomy

Every cost incurred during an incident is logged against a taxonomy that matches policy language:

| Category | Examples | Policy fit |
|----------|----------|-----------|
| Forensics | Mandiant fees | Breach response |
| Legal — privileged | Breach coach hours | Breach response |
| Notification | Mailings, mailing services | Breach response |
| Credit monitoring | Experian fees | Breach response |
| PR | Edelman fees | Breach response |
| Cyber BI loss | Lost revenue calculation | Cyber BI |
| Extra expense | Alternate-region AWS spend | Cyber BI / Extra exp |
| Ransom | Settled with negotiator | Cyber extortion |
| Regulator | Fines (if insurable), defence costs | Regulatory defence |
| Customer remediation | Settlements | Privacy / Network liability |
| Restoration | Engineering hours, vendor recovery costs | Bricking / data restoration |

### 10.3 Privilege and the breach coach

Engaging the breach coach as the first call (within 1 hour) is what places forensic work and decision-making under attorney-client privilege. Without privilege, the forensic report becomes discoverable in later litigation. The breach coach instructs the forensics firm; the forensics firm reports to the breach coach.

### 10.4 The denial cliffs

Claims are denied or reduced most often because:

- Late notice
- Misrepresentation in the application (e.g. attesting to MFA that wasn't actually deployed)
- Breach of cooperation
- Pre-existing known issue
- Excluded conduct (war exclusion, intentional act)
- Sublimit exhaustion misunderstood by insured

SalisAuto's controls against each: notification SLA, control attestations verified by CISO, cooperation clause embedded in IR playbook, prior incidents fully disclosed at renewal, exclusions reviewed annually with CISO.

---

## 11. Premium Optimisation

### 11.1 The compounding loop

Premium discipline is a multi-year game:

- Year 1: clean loss experience + strong controls → modest premium reduction
- Year 2: continued clean experience + improved controls → meaningful reduction
- Year 3: certifications (ISO 22301, ISO 27001) → access to preferred markets

A single bad year resets the loop; a single denied claim due to inadequate controls is multi-year regression.

### 11.2 Levers

| Lever | Effect |
|-------|--------|
| Higher deductible | Premium reduction; balance against P&L tolerance |
| Sublimit acceptance | Premium reduction on rarely-triggered coverages |
| Multi-year policy | Locks pricing; sacrifices flexibility |
| Layering | Lower per-million cost at higher attachment |
| Specialist carriers | Better terms in their niches |
| Captive insurance | Becomes feasible at scale; not yet applicable |

### 11.3 What does not lower premium

- Switching brokers every year (signals shopping, not relationship)
- Hiding losses (always discovered)
- Cutting controls (reverses everything)
- Late renewals (forced to accept what's available)

### 11.4 The board view

The board sees premium as a percentage of revenue and as a multi-year trend. A premium-to-revenue ratio drifting up signals either deteriorating risk profile or market hardening; either way warrants discussion. The 2026 ratio is 0.6%; the target by 2028 is 0.4% as the programme matures.

---

## 12. Use Cases

**Use case 1 — A ransomware event triggers the cyber policy.** The CISO declares within 7 minutes; the broker is on the phone within 47 minutes; the breach coach is engaged before any forensic step; all costs from T+0 are tracked in the taxonomy. At day 90, USD 2.3M of covered costs are submitted; USD 2.15M is paid (USD 100k retention, USD 50k for sublimit on bricking that exceeded cap). No coverage dispute.

**Use case 2 — A Tech E&O claim from a customer over a billing bug.** The GC notifies the broker within 1 hour of receiving the demand letter; the broker engages defence counsel from the panel; the matter settles for USD 850k less the USD 100k retention. The policy responds cleanly.

**Use case 3 — A board director is named in an investor letter alleging misrepresentation.** D&O coverage is triggered Side A; legal defence is paid from policy; the matter dismisses at motion to dismiss. The board director's personal balance sheet is unaffected.

**Use case 4 — The Riyadh HQ floods during a freak rainstorm.** Property responds for SAR 480k of damage; BI responds for 11 days of disruption at SAR 220k; the policy pays cleanly. The event is the trigger for raising the BI limit in the next renewal.

**Use case 5 — An employee diverts a SAR 200k vendor payment to a personal account.** The crime policy responds for SAR 200k less the SAR 25k retention. The internal fraud is escalated to HR and law enforcement.

---

## 13. Related Topics

- `00_theme_overview.md` — programme overview
- `01_business_continuity_plan.md` — operational continuity (insurance is the financial layer)
- `02_disaster_recovery_runbooks.md` — runbooks that trigger insurance calls
- `04_crisis_communications_plan.md` — comms coordinated with broker
- `_TOPIC_EXPANSION_FULL/theme_10_risk_management/` — risk register feeding limit sizing

## 14. Sources

- ISO 31000:2018 — Risk management
- ISO 22301:2019 — Business continuity
- NetDiligence Cyber Claims Study (annual)
- IBM Cost of a Data Breach Report (annual)
- Ponemon Institute cyber-loss studies
- KSA insurance regulator (SAMA Insurance Authority) guidance
- Marsh / Aon / Marsh & McLennan market reports
- AM Best / S&P insurer ratings

## 15. Audiences

- **CFO** — daily owner of this document
- **CISO** — technical sponsor for cyber and Tech E&O
- **CEO** — signs binding documents; approves limits
- **COO** — business interruption and property
- **GC** — claim coordination, contract harmonisation
- **Head of HR** — EPLI coordination
- **Board** — annual portfolio review
- **Broker** — operating partner
- **Enterprise customers** — request certificates of insurance
- **Auditors** — coverage evidence for resilience programme
