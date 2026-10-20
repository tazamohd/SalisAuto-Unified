# Intercompany Agreements: Transfer Pricing, Services, IP Licensing

## Executive Summary

As SalisAuto/SLIS-GMS operates entities across UAE, Kazakhstan/AIFC, and eventually Pakistan, intercompany transactions must be governed by written agreements that satisfy transfer pricing (TP) rules, BEPS substance requirements, and local tax authorities. The three core agreements are: Intercompany Services Agreement (ICSA), Intellectual Property License Agreement (IPLA), and Intercompany Distribution Agreement (IDA). This document defines the agreement architecture, arm's-length pricing methodologies, substance requirements, signing protocol, periodic refresh cadence, and audit defense file. Properly drafted intercompany agreements protect against double taxation, regulatory penalties, and disputed deductions. Improperly drafted ones expose the group to materially adverse adjustments.

## Table of Contents

1. Group Entity Structure Overview
2. Intercompany Services Agreement (ICSA)
3. IP License Agreement (IPLA)
4. Distribution Agreement (IDA)
5. Transfer Pricing Methodology and Documentation
6. Refresh, Signing, and Audit Defense
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Group Entity Structure Overview

```
+--------------------------------------+
| SalisAuto Holdings (UAE)             |
| - Group HQ                           |
| - Owns IP                            |
| - Funds R&D                          |
+--------------------------------------+
            |               |
            v               v
+------------------+   +----------------------+
| SalisAuto FZ     |   | SalisAuto Central    |
| LLC (UAE)        |   | Asia LLC (AIFC)      |
| - Sales hub      |   | - CA-5 sales hub     |
| - Distribution   |   | - Local services     |
+------------------+   +----------------------+
            |
            v
+------------------+
| SalisAuto        |
| Pakistan Pvt Ltd |
| (Phase 3)        |
| - Local sales    |
| - Local support  |
+------------------+
```

Holdings owns the IP and funds R&D. UAE FZ-LLC is the operational headquarters and primary distribution entity. AIFC entity is the Central Asia hub. Pakistan entity (if established) handles local PKR-denominated sales and support.

Intercompany flows: IP license fees from operating entities to Holdings; services fees among operating entities; product/SaaS distribution mark-up between Holdings and operating entities.

## 2. Intercompany Services Agreement (ICSA)

The ICSA governs intra-group services: shared engineering support, group HR, group finance, group IT, group marketing, group legal. Without a written ICSA, local tax authorities may disallow deductions for services received from sister entities.

Key ICSA components:

| Section | Content |
|---|---|
| Parties | Provider entity, recipient entity |
| Services | Detailed scope by category |
| Pricing | Cost-plus methodology, mark-up % |
| Allocation keys | How costs are allocated (headcount, revenue, usage) |
| Payment terms | Quarterly settlement, currency |
| Term and termination | 3-year initial, auto-renew |
| Records and audit | 7-year retention, audit rights |
| Governing law | UAE / AIFC English law as applicable |

Standard mark-ups: routine support services 5%, shared technical services 7-10%, strategic/management services 10-15%. Mark-ups must be benchmarked to comparable transactions.

## 3. IP License Agreement (IPLA)

SalisAuto Holdings owns the core SLIS-GMS platform IP. Operating entities license that IP to sell to customers. The IPLA governs the royalty rate, IP scope, sublicensing, and improvements.

Key IPLA components:

- **Licensed IP:** Defined software, brand marks, trade secrets.
- **Territory:** Defined per licensee (UAE FZ: GCC + Levant; AIFC: CA-5; Pakistan: Pakistan).
- **Royalty rate:** 8-15% of net licensee revenue, based on TP analysis.
- **Sublicensing:** Permitted to end-customers as part of SaaS subscriptions.
- **Improvements:** Improvements by Holdings flow to all licensees; licensee-developed improvements assigned to Holdings.
- **Quality control:** Holdings retains brand quality oversight.
- **Term:** Co-extensive with operating entity existence + 5 years tail.

The royalty rate is the single highest-risk TP element. It must be supported by a benchmarking study (CUP method preferred where comparable licenses exist; PSM as backup). Auditors will challenge royalty rates aggressively.

## 4. Intercompany Distribution Agreement (IDA)

Where Holdings sells software/services to an operating entity which then resells to end-customers, the IDA defines the buy-sell relationship.

```
HOLDINGS -- (IDA buy-sell) --> OPERATING ENTITY -- (customer contract) --> END CUSTOMER
```

Standard IDA pricing uses the Transactional Net Margin Method (TNMM): the operating entity earns a routine distribution margin (operating margin 3-7% of revenue benchmarked) while Holdings retains residual profit attributable to IP.

Alternative model: Operating entity acts as commissionnaire/agent earning a commission (5-12% of revenue), with revenue booked at Holdings. This model has different TP implications and is preferred where local market substance is limited.

| Method | When to use |
|---|---|
| Buy-sell distributor | Operating entity holds local risk, customer relationship |
| Commissionnaire | Local entity is marketing/services support only |
| Limited risk distributor | Hybrid, with risk caps and floor margin |

## 5. Transfer Pricing Methodology and Documentation

Each intercompany flow requires TP documentation appropriate to its materiality.

```
+------------------+----------------------+----------+
| Flow             | TP Method            | Doc Tier |
+------------------+----------------------+----------+
| IP royalty       | CUP / PSM            | Master + |
|                  |                      | Local    |
| Distribution     | TNMM                 | Local    |
| Services         | Cost-plus (CPM)      | Local    |
| Loans / cash     | CUP (interest rates) | Local    |
+------------------+----------------------+----------+
```

The Master File documents group structure, value drivers, intangibles, and consolidated financial picture. Local Files document each entity's specific intercompany transactions. Both are refreshed annually.

Benchmarking studies use commercial databases (RoyaltyStat, S&P Capital IQ, Bureau van Dijk Orbis) for arm's-length ranges. Studies are refreshed every 3 years for stable intangibles, annually for rapidly evolving categories.

## 6. Refresh, Signing, and Audit Defense

Agreements are signed by authorized representatives of each entity with proper board approvals. Signature dates must predate the activity they govern.

Refresh cadence:
- **Annual:** Pricing schedules (mark-ups, allocation keys, royalty rates revisited based on benchmarking refresh).
- **Tri-annual:** Full agreement review, comprehensive benchmarking refresh, audit defense file update.
- **On material change:** New entity, new IP class, new geography, regulatory change.

Audit defense file contents:
1. Signed agreement copies (current + historical).
2. Benchmarking study with comparable set and statistical analysis.
3. Functional analysis (functions, assets, risks per entity).
4. Industry analysis.
5. Annual TP report summarizing actual results vs arm's-length range.
6. Correspondence with tax authorities.
7. Advance pricing arrangement (APA) where applicable.

A complete audit defense file reduces the duration of TP audits and limits the magnitude of any adjustment. Inadequate documentation reverses the burden of proof onto the taxpayer.

## Use Cases

**UC-1: New AIFC entity ICSA signing.** SalisAuto Central Asia LLC formed in AIFC; ICSA executed with UAE FZ-LLC for shared engineering services at cost + 7%. Annual fee estimated at $480K. Allocation key: AIFC engineering hours consumed (timesheet-tracked). Q1 settlement: $112K. Documentation filed.

**UC-2: IPLA royalty audit defense.** UAE FTA opens a TP audit on royalty deductions claimed by FZ-LLC. SalisAuto produces audit defense file: 2024 benchmarking study showing arm's-length range 9-13% for comparable automotive software, actual rate 11.5%. Auditors accept with no adjustment. 6-week audit closes.

**UC-3: Pakistan entity setup IDA.** Phase 3 Pakistan entity formed; IDA executed with Holdings using limited-risk distributor model, 5.5% operating margin floor. Pakistan entity's PKR revenue is matched with USD cost of goods purchased from Holdings; FX risk concentrated at Holdings. Aligns with capital-controls strategy in document 23.

## Related Topics

- Document 21: Lebanon Market Entry
- Document 22: Kazakhstan + Central Asia Entry
- Document 23: Pakistan Market Entry
- Document 24: Country Compliance Calendar

## Sources

- OECD Transfer Pricing Guidelines (2022 update)
- UAE Federal Decree-Law on Corporate Tax (2022)
- AIFC participant rules and TP guidance
- Pakistan Income Tax Ordinance, Sec 108 (TP)
- Big-4 group transfer pricing playbooks (internal references)

## Audiences

CFO, Group Controller, Group Tax Director, Transfer Pricing Manager, General Counsel, External Tax Advisors, Audit Committee, Internal Audit.
