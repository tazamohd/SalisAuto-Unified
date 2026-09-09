# Key Metrics and Milestones

| | |
|---|---|
| **Audience** | Executives, board, investors, function leads reporting against targets |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_executive_summary.md`, `../4-Business and Financial Planning Documents_/02_financial_projections_and_unit_economics.md`, `../../c/Executive_Pack/03_key_metrics_dashboard_definition.md` |

## Summary

The metrics SALIS AUTO manages against, grouped into commercial, product, and operational sets, each with its target and its source. Followed by the delivery milestones the platform has passed and the ones ahead. Targets are planning figures; actuals live in the business intelligence dashboards, not in this document.

## Commercial metrics

| Metric | Target | Notes |
|---|---|---|
| Revenue, year one | 1.1 million US dollars | Riyadh only |
| Revenue, year two | 2.25 million US dollars | Adds Jeddah, Dammam, Khobar, and further Kingdom cities |
| Revenue, year three | 4.5 million US dollars | Adds Gulf cities: Dubai, Doha, Kuwait City, Muscat, Manama |
| Revenue mix, year one | 70 percent subscription, 20 percent transaction, 10 percent advertising | |
| Revenue mix, year three | 60 / 30 / 10 | Marketplace and payment volume compounds |
| Growth rate | 25 percent per quarter | Subscriptions plus transactions |
| Break-even | 18 months, range 18 to 24 | From deployment |
| Cumulative return on investment | Above 150 percent by end of year three | |
| Annual retention | 90 percent | |
| Gross margin on subscription | 70 percent or better | |
| Net promoter score | 50 or above | |

## Product and customer metrics

| Metric | Target |
|---|---|
| Uptime | 99.5 percent or better, tier-dependent up to 99.95 percent |
| Average API response | Under 200 milliseconds |
| 95th percentile API response | Under 500 milliseconds |
| Initial page load | Under 3 seconds |
| TypeScript errors in the build | Zero |
| Operational efficiency lift for the customer | 30 percent |
| Implementation, mid-size garage on cloud | 4 to 6 weeks |
| Implementation, enterprise or franchise | 8 to 10 months |

## The customer's own numbers

The reference model for a five-bay garage with ten technicians and about 200 jobs a month:

| Line | Monthly amount, SAR |
|---|---|
| Subscription | 2,500 |
| Amortised training | 200 |
| Internal IT | 300 |
| **Total cost** | **3,000** |
| Labour efficiency gain, 20 percent | 8,000 |
| No-show reduction, 60 percent | 4,200 |
| Parts upsell, plus 20 percent | 3,500 |
| Software consolidation | 1,800 |
| VAT compliance saving | 1,200 |
| Inventory optimisation | 1,500 |
| **Total benefit** | **20,200** |
| **Net** | **17,200** |

Annualised: SAR 30,000 cost against SAR 242,400 benefit, SAR 212,400 net, about 708 percent annual return. Over three years the model reaches about 2,288 percent. Payback lands inside the first month.

## Delivery milestones reached

| Milestone | State |
|---|---|
| Core platform across 14 delivery phases | Complete, 156 or more modules |
| ZATCA Phase 2 e-invoicing | Live and compliant |
| Arabic right-to-left interface with full translation coverage | Complete, extended to seven languages |
| Role-based access control across 24 roles | Complete |
| Customer portal and customer progressive web app | Live |
| Technician desktop and mobile experience | Live |
| Parts network and purchase agent workspaces | Live |
| Design system version 14.0.0 | Adopted across the interface |
| Production deployment stack with monitoring | Running |

## Milestones ahead

| Milestone | Where it is planned |
|---|---|
| Completion of the legacy route decomposition into modular domain files | `../2-Technical and System Specification Documents_/01_system_specification.md` |
| Native iOS and Android applications | `../../d/Complete_Project_Business_Development/08_Product_or_Service_Development/` |
| First Gulf country entry | `../../d/16_Globalization_Localization_Strategy/03_multi_country_expansion_playbook.md` |
| Formal security certification readiness | `../../b/09_Security & Compliance/03_audit_playbook_summary.md` |
| Hardware integration programme for diagnostic devices | `../../h/4. Emerging Technologies/` |

## Open items

- Actual figures against every target in this document are held in the business intelligence dashboards and are not reproduced here. `[to confirm]`
- The `db:migrate` script referenced by the production image is not yet defined in the package manifest; a runner exists but the script entry must be added before the next production image build. See the deployment documentation.
