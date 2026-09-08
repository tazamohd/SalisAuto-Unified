# Pricing Sheet Template

| | |
|---|---|
| **Audience** | Product marketing, sales, finance, customer success; the source for the public price card |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_financial_model_template.md`, `../Stage_G_Templates/01_pitch_deck_template.md`, `/c/docs/_WRITING/01_briefs/27_pricing_and_sla_tiers.md`, `/c/docs/_WRITING/_PROJECT_PLANS/85_pricing_packaging_laboratory.md` |

## Summary
The pricing sheet is the single internal reference for tiers, prices, SLA terms, feature deltas, discount authority, and how pricing changes are tested. Everything customer-facing (website, proposals, contracts) is derived from it. The worked example is the SALIS AUTO tier card as described in the pricing and SLA brief, with the discount and experiment rules from the financial plan and the pricing laboratory.

## Purpose and when to use
Create it in Stage D once the financial model has a tier mix. Update it only through the pricing change process in section 5; ad hoc edits are not allowed because tenant pricing is immutable after signup unless renegotiated.

## Fill-in structure

### Part 1: Tier card
| Tier | Target customer | Monthly price | Annual price | Included | Uptime SLA | Service credit | Support response |
|---|---|---|---|---|---|---|---|

### Part 2: Add-ons and services
| Item | Price basis | Notes |
|---|---|---|

### Part 3: Feature deltas
| Capability | Tier 1 | Tier 2 | Tier 3 | Enterprise |
|---|---|---|---|---|

### Part 4: Discount governance
| Discount | Approver | Logging |
|---|---|---|

### Part 5: Pricing change process
Steps from proposal to launch, with the evidence required for each risk level.

## SALIS AUTO worked example

### Tier card
| Tier | Target customer | Uptime SLA | Max monthly downtime | Service credit | P1 response (production SLA) | P2 | P3 to P4 |
|---|---|---|---|---|---|---|---|
| Basic | Small single-bay operators needing core features | 99.5% | about 3.6 hours | 5% of monthly fee | 24 hours | 48 hours | 5 business days |
| Standard | Mid-size garages running 200+ jobs a month; advanced reporting and priority support | 99.9% | about 43 minutes | 10% | 8 hours | 24 hours | 3 business days |
| Premium | Franchise-grade; multi-location | 99.95% | about 22 minutes | 15% | 2 hours | 8 hours | 1 business day |
| Enterprise | Bespoke for franchises and multi-location accounts | Negotiated | Negotiated | Negotiated | Negotiated | | |

Price points: the reference mid-size garage pays SAR 2,500 a month subscription (SAR 30,000 a year). Older planning documents publish Starter SAR 299 / Growth SAR 599 / Pro SAR 1,199 a month (annual SAR 2,990 / 5,990 / 11,990) with Chain and Enterprise custom; the "Standard" tier is called "Premium" in some older documents. The published price card is authoritative; mark unconfirmed price points `[to confirm]`.

Billing: monthly or annual. The sales and legal SLA template quotes faster severity-1 response times (Basic 2 hours business hours, Standard 1 hour 24/7, Premium 30 minutes 24/7); the production SLA effective 2026-04-01 governs unless a contract states otherwise.

### Add-ons and services
| Item | Price basis | Notes |
|---|---|---|
| Configuration and customisation | Per client | Part of setup fee |
| Data migration from legacy systems | Per client, by data volume | Secure migration |
| Training | Sessions, tutorials, support resources | Amortised at about SAR 200 a month in the ROI model |
| Advanced analytics, integrations, white-label | Add-on subscriptions | Per the revenue model |
| Parts marketplace commission | Small percentage per order | Transaction stream |
| Payment processing fees | Per transaction | Transaction stream |

### Feature deltas (indicative)
| Capability | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Job cards, invoicing, ZATCA Phase 2, customer portal | Yes | Yes | Yes | Yes |
| Parts inventory, purchase orders, staff roles, basic analytics | `[to confirm]` | Yes | Yes | Yes |
| Advanced reporting, priority support | No | Yes | Yes | Yes |
| Multi-branch consolidation, franchise features | No | No | Yes | Yes |
| Dedicated onboarding specialist and CSM with quarterly reviews | No | No | Yes | Yes |
| Custom SLA, integrations, white-label | No | No | Optional | Yes |

Performance commitments in every SLA: API 95th percentile under 500 ms; database query 99th percentile under 2 seconds; sync latency at most 5 seconds; 30% infrastructure headroom.

### Discount governance
| Discount from list | Approver | Logging |
|---|---|---|
| Under 10% | Account executive | Logged in CRM |
| 10% to 20% | Founder | Logged and audited |
| Over 20% | Founder plus Finance, Board notice once a board exists | Logged and audited |

Legacy pricing is always grandfathered; existing customers are never A/B tested on price; legacy plans sunset only after years with more than 12 months' notice.

### Pricing change process
| Change type | Risk | Evidence required |
|---|---|---|
| Tier copy or reordering, annual prepay incentive, discount caps | Low | Documented experiment; 30-day cohort A/B on new signups |
| New tier launch, new-customer-only price test, geographic test | Medium | Six or more customer interviews; willingness-to-pay study on 100+ prospects; 30-day soft launch; 90-day learning window |
| List price increase, module unbundling | High | Van Westendorp or Gabor-Granger study with 200+ prospects; unit economics review; annual pricing review sign-off |

Implementation rules: pricing changes ship as feature flags; every pricing assignment is audit-logged; legacy tenants get a self-serve upgrade path; UAE (AED) and Bahrain (BHD) tiers are priced independently, not by currency conversion.

## Open items
- Publish the confirmed SAR price for each of Basic, Standard, Premium `[to confirm]`.
- Decide whether the sales SLA template severity times or the production SLA times appear on the public price card.
